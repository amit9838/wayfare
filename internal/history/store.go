// Package history keeps what has been sent, one JSON file for each collection.
// It knows nothing about the app.
package history

import (
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"wayfare/internal/diskfile"
	"wayfare/internal/storage"
)

const (
	// version is written in every file, so that a later format can be told apart.
	version   = 1
	extension = ".json"

	// Max is how many entries a collection keeps.
	Max = 200
	// MaxBody is the longest text body that is kept.
	MaxBody = 256 << 10
)

// Entry is one send.
type Entry struct {
	ID int `json:"id"`
	// At is when it was sent, in milliseconds since 1970.
	At      int64           `json:"at"`
	Request storage.Request `json:"request"`
	// Token is kept only if it names a variable, and so holds no secret.
	Token    string  `json:"token"`
	Status   int     `json:"status"` // 0 if no response came
	Duration float64 `json:"duration"`
	// BodyLeftOut says the body was too long to keep.
	BodyLeftOut bool `json:"bodyLeftOut"`
}

type file struct {
	Version int     `json:"version"`
	Entries []Entry `json:"entries"` // the newest first
}

// Store keeps the history in a folder that only the user can read.
type Store struct {
	Dir string
}

func (s Store) files() diskfile.PerCollection {
	return diskfile.PerCollection{Dir: s.Dir, Extension: extension, What: "the history"}
}

// List returns a collection's entries, the newest first.
func (s Store) List(collection string) ([]Entry, error) {
	data, err := s.files().Read(collection)
	if err != nil {
		return nil, err
	}
	if data == nil {
		return []Entry{}, nil
	}
	var f file
	if err := json.Unmarshal(data, &f); err != nil {
		return nil, fmt.Errorf("read the history: %w", err)
	}
	if f.Version != version {
		return nil, fmt.Errorf("unsupported history version %d", f.Version)
	}
	if f.Entries == nil {
		f.Entries = []Entry{}
	}
	return f.Entries, nil
}

// Add records a send, without its secrets, and drops the oldest past Max.
func (s Store) Add(collection string, entry Entry) error {
	entries, err := s.List(collection)
	if err != nil {
		return err
	}
	entry.ID = 1
	for _, other := range entries {
		entry.ID = max(entry.ID, other.ID+1)
	}
	entries = append([]Entry{withoutSecrets(entry)}, entries...)
	return s.write(collection, entries[:min(len(entries), Max)])
}

// Delete removes one entry.
func (s Store) Delete(collection string, id int) error {
	entries, err := s.List(collection)
	if err != nil {
		return err
	}
	return s.write(collection, slices.DeleteFunc(entries, func(e Entry) bool { return e.ID == id }))
}

// Clear removes a collection's history, even one that cannot be read.
func (s Store) Clear(collection string) error {
	return s.files().Remove(collection)
}

// Rename moves the history of a collection that has been renamed.
func (s Store) Rename(from, to string) error {
	return s.files().Rename(from, to)
}

func (s Store) write(collection string, entries []Entry) error {
	data, err := json.Marshal(file{version, entries})
	if err != nil {
		return fmt.Errorf("encode the history: %w", err)
	}
	return s.files().Write(collection, data)
}

var (
	// a variable, or several, perhaps after the word that says what it is
	onlyVariables = regexp.MustCompile(`^\s*((?i:bearer|basic|token)\s+)?(\{\{[^{}]*\}\}\s*)+$`)
	// the password in https://name:password@host
	password = regexp.MustCompile(`^(\s*[A-Za-z][A-Za-z0-9+.-]*://[^/?#@:]*):[^/?#]*@`)
)

// The headers whose values are secrets.
var secretHeaders = []string{"authorization", "proxy-authorization", "cookie", "x-api-key", "api-key", "x-auth-token"}

// withoutSecrets takes out what should not be written to disk unasked: a record
// is made of every send, whether or not the user meant to keep anything. A
// variable's name is no secret.
func withoutSecrets(e Entry) Entry {
	if !onlyVariables.MatchString(e.Token) {
		e.Token = ""
	}
	e.Request.URL = password.ReplaceAllString(e.Request.URL, "$1@")
	e.Request.Headers = slices.Clone(e.Request.Headers)
	for i, header := range e.Request.Headers {
		secret := slices.Contains(secretHeaders, strings.ToLower(strings.TrimSpace(header.Key)))
		if secret && header.Value != "" && !onlyVariables.MatchString(header.Value) {
			// switched off too, so that it is not sent empty
			e.Request.Headers[i].Value = ""
			e.Request.Headers[i].Off = true
		}
	}
	// code is not something that was sent, and may hold a key of its own
	e.Request.Pre, e.Request.Tests = "", ""
	if len(e.Request.Body.Text) > MaxBody {
		e.Request.Body.Text = ""
		e.BodyLeftOut = true
	}
	return e
}
