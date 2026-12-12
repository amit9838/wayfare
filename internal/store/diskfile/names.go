package diskfile

import (
	"strings"
	"unicode"
)

// MaxSlug is how many runes of a name go into a file name made from it.
const MaxSlug = 60

// Reserved says that Windows keeps the name for a device ("con", "com1"), so
// that no file or folder there can have it, whatever follows the first dot.
func Reserved(name string) bool {
	base, _, _ := strings.Cut(strings.ToLower(name), ".")
	switch base {
	case "con", "prn", "aux", "nul":
		return true
	}
	return len(base) == 4 && (strings.HasPrefix(base, "com") || strings.HasPrefix(base, "lpt")) && unicode.IsDigit(rune(base[3]))
}

// Slug turns a name into a file name that every system can use: "List users!"
// is "list-users". A name with nothing usable in it gives fallback, and one
// that Windows keeps has "-" and fallback added: "con" is "con-request".
func Slug(name, fallback string) string {
	words := strings.FieldsFunc(strings.ToLower(name), func(c rune) bool {
		return !unicode.IsLetter(c) && !unicode.IsDigit(c) && !unicode.IsMark(c)
	})
	runes := []rune(strings.Join(words, "-"))
	s := strings.Trim(string(runes[:min(len(runes), MaxSlug)]), "-")
	switch {
	case s == "":
		return fallback
	case Reserved(s):
		return s + "-" + fallback
	}
	return s
}
