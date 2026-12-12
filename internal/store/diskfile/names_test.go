package diskfile

import (
	"strings"
	"testing"
)

func TestSlugMakesAFileName(t *testing.T) {
	for name, want := range map[string]string{
		"List users!":    "list-users",
		"  Get / by ID ": "get-by-id",
		"Café crème":     "café-crème",
		"Dev":            "dev",
		"":               "request",
		"!!!":            "request",
		"con":            "con-request",
		"COM1":           "com1-request",
		"console":        "console",
	} {
		if got := Slug(name, "request"); got != want {
			t.Errorf("%q: got %q, want %q", name, got, want)
		}
	}
	if long := Slug(strings.Repeat("a", MaxSlug+10), "request"); len(long) != MaxSlug {
		t.Errorf("a long name gave %d runes", len(long))
	}
}

func TestReservedNames(t *testing.T) {
	for name, want := range map[string]bool{
		"con": true, "CON.txt": true, "lpt9": true, "aux": true,
		"com": false, "comx": false, "conference": false, "dev": false,
	} {
		if got := Reserved(name); got != want {
			t.Errorf("%q: got %v", name, got)
		}
	}
}
