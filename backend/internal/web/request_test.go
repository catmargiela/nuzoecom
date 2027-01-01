package web

import (
	"net/http/httptest"
	"testing"
)

func TestClientIP(t *testing.T) {
	r := httptest.NewRequest("GET", "/", nil)
	r.RemoteAddr = "192.0.2.1:1234"
	r.Header.Add("X-Forwarded-For", "10.0.0.1")
	r.Header.Add("X-Forwarded-For", "10.0.0.2, 203.0.113.9") // the proxy's own line comes last
	if got := ClientIP(r, true); got != "203.0.113.9" {
		t.Errorf("behind a proxy: %s", got)
	}
	if got := ClientIP(r, false); got != "192.0.2.1" {
		t.Errorf("without a proxy: %s", got)
	}
}

func TestPageFromHonoursLowerMaximum(t *testing.T) {
	r := httptest.NewRequest("GET", "/?limit=200&page=2", nil)
	if got := PageFrom(r, 48); got != (Page{Limit: 48, Offset: 48}) {
		t.Errorf("got %+v", got)
	}
	if got := PageFrom(r); got.Limit != 200 {
		t.Errorf("got %+v", got)
	}
}
