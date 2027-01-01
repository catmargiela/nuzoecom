package server_test

import (
	"context"
	"encoding/json"
	"net/url"
	"testing"

	"github.com/descope/virtualwebauthn"

	"nuzo/backend/internal/staff"
)

type passkeyStep struct {
	Passkey string
	Options json.RawMessage
}

var backOffice = virtualwebauthn.RelyingParty{Name: "NUZO Administration", ID: "admin.example.test", Origin: testOrigin}

func (c *client) enterPassword() passkeyStep {
	c.t.Helper()
	return call[passkeyStep](c, "POST", "/api/admin/session", object{"email": testEmail, "password": testPassword}, 200)
}

// answerPasskey plays the browser and the device: it creates the passkey or signs with it.
func (c *client) answerPasskey(step passkeyStep, wantStatus int) {
	c.t.Helper()
	call[object](c, "POST", "/api/admin/session/passkey", json.RawMessage(c.sign(step, backOffice)), wantStatus)
}

func (c *client) sign(step passkeyStep, site virtualwebauthn.RelyingParty) string {
	c.t.Helper()
	if step.Passkey == "create" {
		options, err := virtualwebauthn.ParseAttestationOptions(string(step.Options))
		must(c.t, err)
		credential := virtualwebauthn.NewCredential(virtualwebauthn.KeyTypeEC2)
		c.passkey.Options.UserHandle = []byte(options.UserID)
		c.passkey.AddCredential(credential)
		return virtualwebauthn.CreateAttestationResponse(site, c.passkey, credential, *options)
	}
	options, err := virtualwebauthn.ParseAssertionOptions(string(step.Options))
	must(c.t, err)
	return virtualwebauthn.CreateAssertionResponse(site, c.passkey, c.passkey.Credentials[0], *options)
}

func TestPasskeyIsRequired(t *testing.T) {
	c := newClient(t)
	first := c.enterPassword()
	if first.Passkey != "create" {
		t.Fatalf("first sign-in asks to %q a passkey", first.Passkey)
	}
	call[failure](c, "GET", "/api/admin/products", nil, 401) // the password alone opens nothing
	c.answerPasskey(first, 200)
	call[object](c, "GET", "/api/admin/products", nil, 200)

	call[object](c, "DELETE", "/api/admin/session", nil, 204)
	second := c.enterPassword()
	if second.Passkey != "get" {
		t.Fatalf("second sign-in asks to %q a passkey", second.Passkey)
	}
	c.answerPasskey(second, 200)
	call[object](c, "GET", "/api/admin/products", nil, 200)
}

func TestPasskeyRefusals(t *testing.T) {
	c := newClient(t)
	call[failure](c, "POST", "/api/admin/session/passkey", object{}, 401) // no password before

	fake := backOffice
	fake.Origin = "https://admin.example.evil"
	step := c.enterPassword()
	call[failure](c, "POST", "/api/admin/session/passkey", json.RawMessage(c.sign(step, fake)), 401)
	c.answerPasskey(step, 401) // used up by the refused answer

	c.passkey = virtualwebauthn.NewAuthenticator()
	c.login()
	owner := c.passkey
	c.passkey = virtualwebauthn.NewAuthenticator()
	c.passkey.Options.UserHandle = owner.Options.UserHandle
	c.passkey.AddCredential(virtualwebauthn.NewCredential(virtualwebauthn.KeyTypeEC2))
	c.answerPasskey(c.enterPassword(), 401) // someone else's device

	c.passkey = owner
	c.passkey.Options.UserNotVerified = true
	c.answerPasskey(c.enterPassword(), 401) // unlocked without a fingerprint, face or code
	c.passkey.Options.UserNotVerified = false

	step = c.enterPassword()
	_, err := c.pool.Exec(context.Background(), `UPDATE staff_logins SET expires_at = now()`)
	must(t, err)
	c.answerPasskey(step, 401)
	c.answerPasskey(c.enterPassword(), 200)
}

// The password is given on the storefront, the passkey in the back office.
func TestSignInFromTheStorefront(t *testing.T) {
	c := newClient(t)
	shop := *c
	shop.http = newBrowser(t)
	shop.enterPassword()
	address, err := url.Parse(c.base)
	must(t, err)
	token := shop.http.Jar.Cookies(address)[0].Value

	step := call[passkeyStep](c, "POST", "/api/admin/session/resume", object{"token": token}, 200)
	call[failure](c, "GET", "/api/admin/products", nil, 401)
	call[failure](&shop, "POST", "/api/admin/session/resume", object{"token": token}, 401) // works once
	shop.answerPasskey(step, 401)
	c.answerPasskey(step, 200)
	call[object](c, "GET", "/api/admin/products", nil, 200)

	call[failure](c, "POST", "/api/admin/session/resume", object{"token": ""}, 401)
	shop.enterPassword()
	token = shop.http.Jar.Cookies(address)[0].Value
	must(t, staff.Store{Pool: c.pool}.SaveUser(context.Background(), testEmail, "Admin", testPassword))
	call[failure](c, "POST", "/api/admin/session/resume", object{"token": token}, 401) // reset since
}

func TestResetUnlocksTheAccount(t *testing.T) {
	c := newClient(t)
	for range 10 {
		call[failure](c, "POST", "/api/admin/session", object{"email": testEmail, "password": "wrong"}, 401)
	}
	call[failure](c, "POST", "/api/admin/session", object{"email": testEmail, "password": testPassword}, 429)
	must(t, staff.Store{Pool: c.pool}.SaveUser(context.Background(), testEmail, "Admin", testPassword))
	c.login()
}

func TestFirstPasskeyIsAddedOnce(t *testing.T) {
	c := newClient(t)
	late := *c
	late.http = newBrowser(t)
	late.passkey = virtualwebauthn.NewAuthenticator()
	step := late.enterPassword()
	c.login()
	late.answerPasskey(step, 401)
}

func TestResetForgetsThePasskey(t *testing.T) {
	c := newClient(t)
	c.login()
	waiting := *c
	waiting.http = newBrowser(t)
	step := waiting.enterPassword()
	must(t, staff.Store{Pool: c.pool}.SaveUser(context.Background(), testEmail, "Admin", testPassword))
	call[failure](c, "GET", "/api/admin/products", nil, 401)
	waiting.answerPasskey(step, 401)
	if step := c.enterPassword(); step.Passkey != "create" {
		t.Errorf("after a reset, asks to %q a passkey", step.Passkey)
	}
}
