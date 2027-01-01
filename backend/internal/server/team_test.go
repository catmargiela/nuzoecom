package server_test

import (
	"net/http"
	"net/http/cookiejar"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/descope/virtualwebauthn"

	"nuzo/backend/internal/staff"
)

const (
	teamPath = "/api/admin/staff"
	newcomer = "lea@example.test"
)

// as is another person, with their own browser and device.
func (c *client) as(email, password string, wantStatus int) *client {
	c.t.Helper()
	jar, err := cookiejar.New(nil)
	must(c.t, err)
	other := *c
	other.http, other.passkey = &http.Client{Jar: jar}, virtualwebauthn.NewAuthenticator()
	if wantStatus != 200 {
		call[failure](&other, "POST", "/api/admin/session", object{"email": email, "password": password}, wantStatus)
		return &other
	}
	other.answerPasskey(call[passkeyStep](&other, "POST", "/api/admin/session", object{"email": email, "password": password}, 200), 200)
	return &other
}

func (c *client) member(email string) staff.Member {
	c.t.Helper()
	for _, member := range call[[]staff.Member](c, "GET", teamPath, nil, 200) {
		if member.Email == email {
			return member
		}
	}
	c.t.Fatalf("no account %s", email)
	return staff.Member{}
}

type first struct{ InitialPassword string }

func (c *client) invite() string {
	c.t.Helper()
	return call[first](c, "POST", teamPath, object{"email": " Lea@Example.test ", "name": "Léa", "owner": true, "password": testPassword}, 200).InitialPassword
}

func TestTeamMemberComesAndGoes(t *testing.T) {
	c := newClient(t)
	call[failure](c, "GET", teamPath, nil, 401)
	c.login()
	password := c.invite()
	if len(strings.ReplaceAll(password, "-", "")) != 20 {
		t.Errorf("first password of %d characters", len(password))
	}
	if member := c.member(newcomer); member.HasPasskey || member.Disabled || member.Name != "Léa" {
		t.Errorf("new member: %+v", member)
	}
	if got := call[failure](c, "POST", teamPath, object{"email": newcomer, "name": "Autre", "owner": true, "password": testPassword}, 422); got.Error.Fields["email"] == "" {
		t.Error("the same address twice")
	}
	lea := c.as(newcomer, password, 200)
	member := c.member(newcomer)
	if !member.HasPasskey || member.LastSignIn == nil {
		t.Errorf("after signing in: %+v", member)
	}

	access := teamPath + "/" + member.ID
	call[object](c, "PUT", access+"/disabled", object{"disabled": true, "password": testPassword}, 204)
	call[failure](lea, "GET", teamPath, nil, 401)
	c.as(newcomer, password, 401)
	call[failure](c, "POST", access+"/reset", object{"password": testPassword}, 404) // closed: to be opened first
	call[object](c, "PUT", access+"/disabled", object{"disabled": false, "password": testPassword}, 204)
	call[failure](lea, "GET", teamPath, nil, 401) // the former session stays ended

	replaced := call[first](c, "POST", access+"/reset", object{"password": testPassword}, 200).InitialPassword
	c.as(newcomer, password, 401)
	c.as(newcomer, replaced, 200) // with a new passkey
}

func TestTeamNeedsThePassword(t *testing.T) {
	c := newClient(t)
	c.login()
	c.invite()
	lea, me := c.member(newcomer).ID, c.member(testEmail).ID
	for _, body := range []object{{"email": "x", "name": "X", "owner": true, "password": testPassword}, {"email": "x@example.test", "name": " ", "owner": true, "password": testPassword}} {
		call[failure](c, "POST", teamPath, body, 422)
	}
	call[failure](c, "PUT", teamPath+"/"+me+"/disabled", object{"disabled": true, "password": testPassword}, 409)
	call[failure](c, "POST", teamPath+"/"+me+"/reset", object{"password": testPassword}, 409)
	if got := call[failure](c, "PUT", teamPath+"/"+lea+"/disabled", object{"disabled": true, "password": "wrong"}, 422); got.Error.Fields["password"] == "" {
		t.Fatal("no message on the password")
	}
	// Nine more wrong ones.
	c.exec(`UPDATE rate_limits SET count = count + 9 WHERE key LIKE 'staff-confirm:%'`)
	call[failure](c, "PUT", teamPath+"/"+lea+"/disabled", object{"disabled": true, "password": testPassword}, 429)
	if c.member(newcomer).Disabled {
		t.Error("disabled without the password")
	}
}

func TestChangeOwnPassword(t *testing.T) {
	const next = "another long password"
	c := newClient(t)
	c.login()
	elsewhere := *c
	jar, err := cookiejar.New(nil)
	must(t, err)
	elsewhere.http = &http.Client{Jar: jar}
	elsewhere.login()
	const own = "/api/admin/session/password"
	call[failure](c, "PUT", own, object{"password": testPassword, "next": "short"}, 422)
	call[failure](c, "PUT", own, object{"password": "wrong", "next": next}, 422)
	call[object](c, "PUT", own, object{"password": testPassword, "next": next}, 204)
	call[object](c, "GET", "/api/admin/session", nil, 200)
	call[failure](&elsewhere, "GET", "/api/admin/session", nil, 401)
	if step := call[passkeyStep](&elsewhere, "POST", "/api/admin/session", object{"email": testEmail, "password": next}, 200); step.Passkey != "get" {
		t.Errorf("the passkey was lost: %q", step.Passkey)
	}
}

func TestTwoPeopleCannotLockEachOtherOut(t *testing.T) {
	c := newClient(t)
	c.login()
	password := c.invite()
	lea := c.as(newcomer, password, 200)
	me, her := c.member(testEmail).ID, c.member(newcomer).ID
	var wg sync.WaitGroup
	for _, try := range []struct {
		who          *client
		id, password string
	}{{c, her, testPassword}, {lea, me, password}} {
		wg.Go(func() {
			body := strings.NewReader(`{"disabled":true,"password":"` + try.password + `"}`)
			req, err := http.NewRequest("PUT", c.base+teamPath+"/"+try.id+"/disabled", body)
			if err != nil {
				t.Error(err)
				return
			}
			res, err := try.who.http.Do(req)
			if err != nil {
				t.Error(err)
				return
			}
			_ = res.Body.Close()
		})
	}
	wg.Wait()
	if n := c.count(`SELECT count(*) FROM staff_users WHERE NOT disabled`); n != 1 {
		t.Errorf("%d people can still sign in, want 1", n)
	}
}

// Someone whose account is being reset must not undo it with a change confirmed just before.
func TestResetBeatsAChangeUnderWay(t *testing.T) {
	c := newClient(t)
	c.login()
	ctx := t.Context()
	tx, err := c.pool.Begin(ctx)
	must(t, err)
	defer func() { _ = tx.Rollback(ctx) }()
	_, err = tx.Exec(ctx, `SELECT id FROM staff_users FOR UPDATE`)
	must(t, err)
	status := make(chan int, 1)
	go func() {
		defer close(status)
		req, err := http.NewRequest("PUT", c.base+"/api/admin/session/password", strings.NewReader(`{"password":"`+testPassword+`","next":"the thief's own password"}`))
		if err != nil {
			t.Error(err)
			return
		}
		res, err := c.http.Do(req)
		if err != nil {
			t.Error(err)
			return
		}
		_ = res.Body.Close()
		status <- res.StatusCode
	}()
	// Until the change, its password already confirmed, waits for the lock.
	for c.count(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`) == 0 {
		select {
		case got := <-status:
			t.Fatalf("answered %d without waiting", got)
		case <-time.After(10 * time.Millisecond):
		}
	}
	_, err = tx.Exec(ctx, `UPDATE staff_users SET password_hash = 'reset'`)
	must(t, err)
	must(t, tx.Commit(ctx))
	if got := <-status; got != 401 {
		t.Errorf("status %d, want 401", got)
	}
	if c.count(`SELECT count(*) FROM staff_users WHERE password_hash = 'reset'`) != 1 {
		t.Error("the reset was undone")
	}
}
