package adminui

import (
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestHandler(t *testing.T) {
	handler := Handler(fstest.MapFS{"index.html": {Data: []byte("<html>app")}, "assets/a.js": {Data: []byte("code")}, "secret/x": {Data: []byte("x")}})
	for _, test := range []struct {
		path, body, cache string
		status            int
	}{
		{"/", "<html>app", "no-cache", 200},
		{"/orders/123", "<html>app", "no-cache", 200},
		{"/secret", "<html>app", "no-cache", 200}, // folders are never listed
		{"/assets/a.js", "code", "public, max-age=31536000, immutable", 200},
		{"/assets/old.js", "404", "", 404},
		{"/../../etc/passwd", "invalid URL path", "", 400},
	} {
		res := httptest.NewRecorder()
		handler.ServeHTTP(res, httptest.NewRequest("GET", test.path, nil))
		if res.Code != test.status || !strings.HasPrefix(res.Body.String(), test.body) || res.Header().Get("Cache-Control") != test.cache {
			t.Errorf("%s: %d %q %q", test.path, res.Code, res.Body, res.Header().Get("Cache-Control"))
		}
		if res.Header().Get("Content-Security-Policy") == "" {
			t.Errorf("%s: no policy", test.path)
		}
	}
}
