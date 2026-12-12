package history

import (
	"testing"

	"wayfare/internal/store/storage"
)

func TestTellsASecretNameByItsWords(t *testing.T) {
	for name, want := range map[string]bool{
		"Authorization":       true,
		"Proxy-Authorization": true,
		"Cookie":              true,
		"X-Api-Key":           true,
		"api_key":             true,
		"apiKey":              true,
		"apikey":              true,
		"X-Access-Token":      true,
		"access_token":        true,
		"client_secret":       true,
		"password":            true,
		"X-Auth-Token":        true,
		"Accept":              false,
		"keyword":             false,
		"author":              false,
		"page":                false,
		"Content-Type":        false,
	} {
		if got := isSecretName(name); got != want {
			t.Errorf("%s: got %v", name, got)
		}
	}
}

func TestEmptiesSecretQueryValues(t *testing.T) {
	for address, want := range map[string]string{
		"https://a.test/x?api_key=abc&page=2":           "https://a.test/x?api_key=&page=2",
		"https://a.test/x?q=1&access_token=abc#top":     "https://a.test/x?q=1&access_token=#top",
		"https://a.test/x?api%5Fkey=abc":                "https://a.test/x?api%5Fkey=",
		"{{base}}/x?token={{token}}&keyword=shoes":      "{{base}}/x?token={{token}}&keyword=shoes",
		"https://a.test/x?flag&password=hunter2&page=1": "https://a.test/x?flag&password=&page=1",
		"https://a.test/x#a?token=abc":                  "https://a.test/x#a?token=abc",
		"https://a.test/x":                              "https://a.test/x",
	} {
		if got := withoutSecretQuery(address); got != want {
			t.Errorf("%s: got %s", address, got)
		}
	}
}

func TestEmptiesSecretRowsButNotFiles(t *testing.T) {
	rows := []storage.Row{
		{Key: "password", Value: "hunter2"},
		{Key: "client_secret", Value: "{{secret}}"},
		{Key: "key", Value: "/tmp/upload.pem", File: true},
		{Key: "name", Value: "Amy"},
	}
	got := withoutSecretRows(rows)
	if got[0].Value != "" || !got[0].Off {
		t.Errorf("password: %+v", got[0])
	}
	if got[1].Value != "{{secret}}" || got[2].Value != "/tmp/upload.pem" || got[3].Value != "Amy" {
		t.Errorf("got %+v", got)
	}
	if rows[0].Value != "hunter2" {
		t.Error("changed what it was given")
	}
}
