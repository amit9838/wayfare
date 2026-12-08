package main

import (
	"net/http"
	"net/url"
	"path/filepath"
	"testing"

	"wayfare/internal/storage"
)

func TestCookiesFollowTheirCollection(t *testing.T) {
	jars := &cookieJars{}
	s := &CollectionService{store: storage.Store{Dir: filepath.Join(t.TempDir(), "collections")}, cookies: jars}
	u := &url.URL{Scheme: "http", Host: "example.test"}
	count := func(collection string) int {
		t.Helper()
		jar, err := jars.of(collection)
		if err != nil {
			t.Fatal(err)
		}
		return len(jar.Cookies(u))
	}

	first, err := s.CreateCollection("First")
	if err != nil {
		t.Fatal(err)
	}
	jar, err := jars.of(first)
	if err != nil {
		t.Fatal(err)
	}
	jar.SetCookies(u, []*http.Cookie{{Name: "session", Value: "abc"}})
	if count("Other") != 0 {
		t.Error("another collection sees the cookie")
	}

	second, err := s.RenameCollection(first, "Second")
	if err != nil {
		t.Fatal(err)
	}
	if count(second) != 1 || count(first) != 0 {
		t.Error("the cookie did not move with the collection")
	}

	if err := s.DeleteCollection(second); err != nil {
		t.Fatal(err)
	}
	if count(second) != 0 {
		t.Error("the cookie outlived its collection")
	}
}

func TestNoCookieForAWholeSuffix(t *testing.T) {
	jar, err := new(cookieJars).of("First")
	if err != nil {
		t.Fatal(err)
	}
	at := func(host string) *url.URL { return &url.URL{Scheme: "http", Host: host} }
	jar.SetCookies(at("api.example.co.uk"), []*http.Cookie{
		{Name: "wide", Value: "1", Domain: "co.uk"},
		{Name: "site", Value: "2", Domain: "example.co.uk"},
	})
	if got := jar.Cookies(at("other.co.uk")); len(got) != 0 {
		t.Errorf("another site is sent %v", got)
	}
	if got := jar.Cookies(at("www.example.co.uk")); len(got) != 1 || got[0].Name != "site" {
		t.Errorf("the same site is sent %v", got)
	}
}

func TestClearingOneSite(t *testing.T) {
	jars := &cookieJars{}
	s := &RequestService{cookies: jars}
	jar, err := jars.of("First")
	if err != nil {
		t.Fatal(err)
	}
	set := func(address string, cookie http.Cookie) {
		t.Helper()
		u, err := url.Parse(address)
		if err != nil {
			t.Fatal(err)
		}
		jar.SetCookies(u, []*http.Cookie{&cookie})
	}
	set("http://api.example.co.uk/auth/login", http.Cookie{Name: "session", Value: "1"}) // path /auth
	set("http://www.example.co.uk/", http.Cookie{Name: "wide", Value: "2", Domain: "example.co.uk", Path: "/"})
	set("http://127.0.0.1:8080/", http.Cookie{Name: "local", Value: "3"})

	for address, want := range map[string]string{
		"api.example.co.uk/auth/me":   "example.co.uk",
		"https://shop.example.co.uk/": "example.co.uk",
		"http://127.0.0.1:9000/":      "127.0.0.1",
		"http://other.co.uk/":         "",
		"http://{{host}}/":            "",
		"":                            "",
	} {
		if got := s.CookieSite("First", address); got != want {
			t.Errorf("%q: %q, want %q", address, got, want)
		}
	}
	if got := s.CookieSite("Other", "api.example.co.uk/auth/me"); got != "" {
		t.Errorf("another collection: %q", got)
	}

	s.ClearCookies("First", "shop.example.co.uk")

	for _, address := range []string{"api.example.co.uk/auth/me", "www.example.co.uk"} {
		if got := s.CookieSite("First", address); got != "" {
			t.Errorf("%s still has cookies", address)
		}
	}
	if s.CookieSite("First", "127.0.0.1") == "" {
		t.Error("another site's cookie was cleared")
	}
}
