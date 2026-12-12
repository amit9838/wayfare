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

func TestFreeNameCountsUpPastTakenOnes(t *testing.T) {
	root, err := OpenFolder(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	if err := root.Mkdir("users", 0o700); err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"list", "list-2", "list-3"} {
		got, err := FreeName(root, "users", "list", ".yaml")
		if err != nil || got != want {
			t.Fatalf("got %q, %v; want %q", got, err, want)
		}
		if err := Write(root, "users/"+got+".yaml", nil); err != nil {
			t.Fatal(err)
		}
	}
	// another folder, or another extension, is not in the way
	for dir, ext := range map[string]string{".": ".yaml", "users": ".json"} {
		if got, err := FreeName(root, dir, "list", ext); err != nil || got != "list" {
			t.Errorf("%s %s: got %q, %v", dir, ext, got, err)
		}
	}
}
