package engine

import (
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"testing"
	"time"
)

func TestKeepsCookiesBetweenRequests(t *testing.T) {
	server := serve(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/login":
			http.SetCookie(w, &http.Cookie{Name: "session", Value: "abc", Path: "/", HttpOnly: true})
			http.Redirect(w, r, "/me", http.StatusFound)
		default:
			_, _ = io.WriteString(w, r.Header.Get("Cookie"))
		}
	})
	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatal(err)
	}

	login := mustSend(t, Request{URL: server.URL + "/login", Jar: jar})
	if login.Body != "session=abc" {
		t.Errorf("the redirect sent %q", login.Body)
	}
	// set by the redirect, not by the last response
	if len(login.Cookies) != 1 || login.Cookies[0].Name != "session" || !login.Cookies[0].HTTPOnly {
		t.Errorf("cookies %+v", login.Cookies)
	}

	if later := mustSend(t, Request{URL: server.URL + "/me", Jar: jar}); later.Body != "session=abc" || len(later.Cookies) != 0 {
		t.Errorf("sent %q, set %+v", later.Body, later.Cookies)
	}
	if off := mustSend(t, Request{URL: server.URL + "/me", Jar: jar, NoCookies: true}); off.Body != "" {
		t.Errorf("with cookies off sent %q", off.Body)
	}
	if without := mustSend(t, Request{URL: server.URL + "/me"}); without.Body != "" {
		t.Errorf("with no jar sent %q", without.Body)
	}
	if refused := mustSend(t, Request{URL: server.URL + "/login", NoRedirects: true}); len(refused.Cookies) != 1 {
		t.Errorf("cookies of a redirect not followed: %+v", refused.Cookies)
	}
}

func TestDescribesWhenACookieEnds(t *testing.T) {
	now := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	u := &url.URL{Scheme: "https", Host: "api.example.test:8443"}
	for name, test := range map[string]struct {
		cookie  http.Cookie
		expires string
		removed bool
	}{
		"no end date":     {cookie: http.Cookie{}},
		"expires":         {cookie: http.Cookie{Expires: now.Add(time.Hour)}, expires: "2026-01-02T04:04:05Z"},
		"max age wins":    {cookie: http.Cookie{MaxAge: 60, Expires: now.Add(-time.Hour)}, expires: "2026-01-02T03:05:05Z"},
		"max age of zero": {cookie: http.Cookie{MaxAge: -1}, removed: true},
		"already expired": {cookie: http.Cookie{Expires: now.Add(-time.Hour)}, removed: true},
	} {
		got := describe(u, &test.cookie, now)
		if got.Expires != test.expires || got.Removed != test.removed || got.Domain != "api.example.test" {
			t.Errorf("%s: %+v", name, got)
		}
	}
}
