// Package adminui serves the built back-office interface (admin/ in the repository).
package adminui

import (
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// Everything comes from this server; the inline styles are positions set by React.
const policy = "default-src 'self'; img-src 'self' https: blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

// Handler answers page addresses with index.html, whose router takes over from there.
func Handler(files fs.FS) http.Handler {
	server := http.FileServerFS(files)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		header := w.Header()
		header.Set("Content-Security-Policy", policy)
		header.Set("X-Frame-Options", "DENY")
		header.Set("Referrer-Policy", "same-origin")
		header.Set("X-Robots-Tag", "noindex, nofollow")
		name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		asset := strings.HasPrefix(name, "assets/")
		if info, err := fs.Stat(files, name); err == nil && !info.IsDir() {
			if asset { // named after its content
				header.Set("Cache-Control", "public, max-age=31536000, immutable")
			}
			server.ServeHTTP(w, r)
			return
		}
		if asset { // an old page asking for a file of a former version
			http.NotFound(w, r)
			return
		}
		header.Set("Cache-Control", "no-cache")
		http.ServeFileFS(w, r, files, "index.html")
	})
}
