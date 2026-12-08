package main

import (
	"fmt"
	"net"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"strings"
	"sync"

	"golang.org/x/net/publicsuffix"

	"wayfare/internal/engine"
)

// siteOf is the domain that cookies are grouped under: example.co.uk for
// api.example.co.uk, and the host itself for localhost or an IP address.
func siteOf(u *url.URL) string {
	host := strings.ToLower(u.Hostname())
	if net.ParseIP(host) == nil {
		if site, err := publicsuffix.EffectiveTLDPlusOne(host); err == nil {
			return site
		}
	}
	return host
}

// siteJar is a cookie jar that can also forget one site's cookies. A
// cookiejar.Jar cannot list what it holds, so this notes what was set.
type siteJar struct {
	*cookiejar.Jar
	mu  sync.Mutex
	set map[string]map[string]setCookie // by site, then by what tells cookies apart
}

type setCookie struct {
	from   url.URL
	cookie http.Cookie
}

func newSiteJar() (*siteJar, error) {
	// The list stops a server setting a cookie for a whole suffix, such as co.uk.
	jar, err := cookiejar.New(&cookiejar.Options{PublicSuffixList: publicsuffix.List})
	if err != nil {
		return nil, fmt.Errorf("make a cookie jar: %w", err)
	}
	return &siteJar{Jar: jar, set: map[string]map[string]setCookie{}}, nil
}

func (j *siteJar) SetCookies(u *url.URL, cookies []*http.Cookie) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.Jar.SetCookies(u, cookies)
	site := siteOf(u)
	if j.set[site] == nil {
		j.set[site] = map[string]setCookie{}
	}
	for _, c := range cookies {
		key := strings.Join([]string{u.Host, u.Path, c.Name, c.Domain, c.Path}, "\n")
		j.set[site][key] = setCookie{*u, *c}
	}
}

// forget removes a site's cookies, by setting each one again as expired.
func (j *siteJar) forget(site string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	for _, s := range j.set[site] {
		s.cookie.MaxAge = -1
		j.Jar.SetCookies(&s.from, []*http.Cookie{&s.cookie})
	}
	delete(j.set, site)
}

// remove forgets the cookies of a name that are sent to an address, and leaves
// those of the same name that go elsewhere.
func (j *siteJar) remove(u *url.URL, name string) error {
	j.mu.Lock()
	defer j.mu.Unlock()
	site := siteOf(u)
	for key, s := range j.set[site] {
		if s.cookie.Name != name {
			continue
		}
		// a jar holding only this one tells whether it goes to the address
		alone, err := newSiteJar()
		if err != nil {
			return err
		}
		cookie := s.cookie
		alone.Jar.SetCookies(&s.from, []*http.Cookie{&cookie})
		if len(alone.Jar.Cookies(u)) == 0 {
			continue
		}
		cookie.MaxAge = -1
		j.Jar.SetCookies(&s.from, []*http.Cookie{&cookie})
		delete(j.set[site], key)
	}
	return nil
}

// cookieJars holds one cookie jar for each collection. They are kept in memory
// only, as cookies often carry session tokens. A nil *cookieJars keeps none.
type cookieJars struct {
	mu   sync.Mutex
	jars map[string]*siteJar
}

// of returns a collection's jar, making it when first asked.
func (c *cookieJars) of(collection string) (http.CookieJar, error) {
	if c == nil {
		return nil, nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if jar, ok := c.jars[collection]; ok {
		return jar, nil
	}
	jar, err := newSiteJar()
	if err != nil {
		return nil, err
	}
	if c.jars == nil {
		c.jars = map[string]*siteJar{}
	}
	c.jars[collection] = jar
	return jar, nil
}

// applying returns a collection's jar and the address, if the jar has cookies
// to send there. The address may be half typed.
func (c *cookieJars) applying(collection, address string) (*siteJar, *url.URL) {
	u, err := engine.ParseURL(address)
	if c == nil || err != nil {
		return nil, nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	jar, ok := c.jars[collection]
	if !ok || len(jar.Cookies(u)) == 0 {
		return nil, nil
	}
	return jar, u
}

// rename keeps a collection's cookies with it under its new name.
func (c *cookieJars) rename(from, to string) {
	if c == nil {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	jar, ok := c.jars[from]
	delete(c.jars, from)
	if ok {
		c.jars[to] = jar
	}
}

// drop forgets a deleted collection's cookies, so that a later one of the same
// name does not get them.
func (c *cookieJars) drop(collection string) {
	if c == nil {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.jars, collection)
}
