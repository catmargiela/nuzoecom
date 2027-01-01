// Package staff manages back-office accounts and their sessions.
package staff

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"strings"
	"unicode/utf8"

	"golang.org/x/crypto/argon2"
)

const (
	argonTime    = 3
	argonMemory  = 64 * 1024 // KiB
	argonThreads = 4
	keyLength    = 32
	saltLength   = 16

	passwordMin = 12
	passwordMax = 200
)

var encoding = base64.RawURLEncoding

func hashWith(password string, salt []byte) []byte {
	return argon2.IDKey([]byte(password), salt, argonTime, argonMemory, argonThreads, keyLength)
}

func allowedLength(password string) bool {
	length := utf8.RuneCountInString(password)
	return length >= passwordMin && length <= passwordMax
}

// HashPassword returns "argon2id$<salt>$<key>"; the cost settings are fixed above.
func HashPassword(password string) (string, error) {
	if !allowedLength(password) {
		return "", errors.New("password must have between 12 and 200 characters")
	}
	salt := make([]byte, saltLength)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	return "argon2id$" + encoding.EncodeToString(salt) + "$" + encoding.EncodeToString(hashWith(password, salt)), nil
}

// hashing caps the computations running at once: each one takes 64 MiB.
var hashing = make(chan struct{}, 2)

// hashQueued waits like verifyQueued.
func hashQueued(ctx context.Context, password string) (string, error) {
	select {
	case hashing <- struct{}{}:
		defer func() { <-hashing }()
		return HashPassword(password)
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

// verifyQueued waits for a free slot, or gives up with the request.
func verifyQueued(ctx context.Context, password, stored string) (bool, error) {
	select {
	case hashing <- struct{}{}:
		defer func() { <-hashing }()
		return verifyPassword(password, stored), nil
	case <-ctx.Done():
		return false, ctx.Err()
	}
}

func verifyPassword(password, stored string) bool {
	parts := strings.Split(stored, "$")
	if len(parts) != 3 || parts[0] != "argon2id" {
		return false
	}
	salt, saltErr := encoding.DecodeString(parts[1])
	key, keyErr := encoding.DecodeString(parts[2])
	if saltErr != nil || keyErr != nil {
		return false
	}
	return subtle.ConstantTimeCompare(hashWith(password, salt), key) == 1
}
