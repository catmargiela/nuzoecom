// Package media stores uploaded images on disk and serves them.
package media

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"

	"nuzo/backend/internal/web"
)

const maxUpload = 10 << 20

// extensions lists the accepted types, recognised from the bytes. No SVG: it can hold scripts.
var extensions = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

var namePattern = regexp.MustCompile(`^[0-9a-f]{64}\.(jpg|png|webp)$`)

type Store struct{ Dir string }

// Save names the file after its content, so the same image is stored once. It returns its URL path.
func (s Store) Save(content []byte) (string, error) {
	extension, ok := extensions[http.DetectContentType(content)]
	if !ok {
		return "", web.Invalid(map[string]string{"file": "Image JPEG, PNG ou WebP attendue."})
	}
	sum := sha256.Sum256(content)
	name := hex.EncodeToString(sum[:]) + extension
	if err := os.MkdirAll(s.Dir, 0o755); err != nil {
		return "", err
	}
	temporary, err := os.CreateTemp(s.Dir, "upload-*")
	if err != nil {
		return "", err
	}
	defer os.Remove(temporary.Name()) // gone already once renamed
	_, writeErr := temporary.Write(content)
	if err := errors.Join(writeErr, temporary.Chmod(0o644), temporary.Close()); err != nil {
		return "", err
	}
	return "/media/" + name, os.Rename(temporary.Name(), filepath.Join(s.Dir, name))
}

// Upload expects the image in the "file" field of a multipart form.
func (s Store) Upload(w http.ResponseWriter, r *http.Request) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxUpload+64<<10)
	file, header, err := r.FormFile("file")
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			return tooLargeError
		}
		return web.BadRequest("Envoyez l’image dans le champ « file ».")
	}
	defer r.MultipartForm.RemoveAll()
	defer file.Close()
	if header.Size > maxUpload {
		return tooLargeError
	}
	content, err := io.ReadAll(file)
	if err != nil {
		return err
	}
	url, err := s.Save(content)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusCreated, map[string]string{"url": url})
	return nil
}

var tooLargeError = &web.Error{Status: http.StatusRequestEntityTooLarge, Code: "too_large", Message: "10 Mo au maximum par image."}

func (s Store) Serve(w http.ResponseWriter, r *http.Request) error {
	name := r.PathValue("name")
	path := filepath.Join(s.Dir, name)
	if !namePattern.MatchString(name) {
		return web.NotFound("Image introuvable.")
	}
	if _, err := os.Stat(path); errors.Is(err, os.ErrNotExist) {
		return web.NotFound("Image introuvable.")
	}
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeFile(w, r, path)
	return nil
}
