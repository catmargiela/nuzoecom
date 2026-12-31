// Package config reads the settings of the server from the environment.
package config

import (
	"errors"
	"fmt"
	"net/mail"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Addr        string
	DatabaseURL string
	// MediaDir holds the uploaded images, served under /media/.
	MediaDir string
	// AdminDir holds the built back-office interface; empty serves the API alone.
	AdminDir string
	// CookieSecure is true unless the server runs over plain HTTP on a dev machine.
	CookieSecure bool
	// TrustProxy reads the visitor's IP from X-Forwarded-For; only behind a proxy that sets it.
	TrustProxy bool
	// HTTPTimeout bounds reading a request and writing its answer.
	HTTPTimeout time.Duration
	// AdminURLs are the addresses of the back office; passkeys belong to the first one's host name.
	AdminURLs []string
	// SiteURL is the storefront's origin, for links in e-mails. The settings below are
	// optional: without them refunds are refused and e-mails wait.
	SiteURL   string
	StripeKey string
	ResendKey string
	// EmailFrom is the sender of every e-mail, on a domain verified at Resend.
	EmailFrom string
}

var (
	stripeKeyPattern = regexp.MustCompile(`^(sk|rk)_(test|live)_[A-Za-z0-9]+$`)
	resendKeyPattern = regexp.MustCompile(`^re_[A-Za-z0-9_]+$`)
)

func Load() (Config, error) {
	cfg := Config{
		Addr:        envOr("ADDR", "127.0.0.1:8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		MediaDir:    envOr("MEDIA_DIR", "var/media"),
		AdminDir:    os.Getenv("ADMIN_DIR"),
	}
	if cfg.DatabaseURL == "" {
		return Config{}, errors.New("DATABASE_URL is required")
	}
	var err error
	if cfg.CookieSecure, err = envBool("COOKIE_SECURE", true); err != nil {
		return Config{}, err
	}
	if cfg.TrustProxy, err = envBool("TRUST_PROXY", false); err != nil {
		return Config{}, err
	}
	if cfg.HTTPTimeout, err = time.ParseDuration(envOr("HTTP_TIMEOUT", "60s")); err != nil || cfg.HTTPTimeout <= 0 {
		return Config{}, errors.New("HTTP_TIMEOUT must be a positive duration such as 60s")
	}
	cfg.AdminURLs = strings.Split(envOr("ADMIN_URL", "http://localhost:8080,http://localhost:5180"), ",")
	for _, address := range cfg.AdminURLs {
		if !isOrigin(address) {
			return Config{}, errors.New("ADMIN_URL must hold http(s) addresses without a path, separated by commas")
		}
	}
	return cfg, cfg.loadServices()
}

// loadServices never quotes a rejected value: it may be a secret.
func (cfg *Config) loadServices() error {
	cfg.SiteURL = os.Getenv("SITE_URL")
	if cfg.SiteURL != "" && !isOrigin(strings.TrimSuffix(cfg.SiteURL, "/")) {
		return errors.New("SITE_URL must be an http(s) address")
	}
	cfg.StripeKey = strings.TrimSpace(os.Getenv("STRIPE_SECRET_KEY"))
	if cfg.StripeKey != "" && !stripeKeyPattern.MatchString(cfg.StripeKey) {
		return errors.New("STRIPE_SECRET_KEY is malformed")
	}
	cfg.ResendKey = strings.TrimSpace(os.Getenv("RESEND_API_KEY"))
	if cfg.ResendKey != "" && !resendKeyPattern.MatchString(cfg.ResendKey) {
		return errors.New("RESEND_API_KEY is malformed")
	}
	cfg.EmailFrom = strings.TrimSpace(os.Getenv("EMAIL_FROM"))
	if from, err := mail.ParseAddress(cfg.EmailFrom); cfg.ResendKey != "" && (err != nil || from.Address != cfg.EmailFrom) {
		return errors.New("EMAIL_FROM must be a plain e-mail address")
	}
	return nil
}

func isOrigin(address string) bool {
	u, err := url.Parse(address)
	return err == nil && u.Host != "" && (u.Scheme == "https" || u.Scheme == "http") && u.Scheme+"://"+u.Host == address
}

func envOr(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func envBool(name string, fallback bool) (bool, error) {
	raw := os.Getenv(name)
	if raw == "" {
		return fallback, nil
	}
	value, err := strconv.ParseBool(raw)
	if err != nil {
		return false, fmt.Errorf("%s must be true or false", name)
	}
	return value, nil
}
