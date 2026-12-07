package storage

import (
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
)

func example(name string) Request {
	return Request{
		Name:    name,
		Method:  "POST",
		URL:     "{{baseUrl}}/v1/users?limit=2",
		Params:  []Row{{Key: "page", Value: "1", Off: true}},
		Headers: []Row{{Key: "Accept", Value: "*/*", Description: "anything"}},
		Body:    Body{Type: BodyJSON, Text: "{\n  \"a\": \"yes\"\n}"},
		Auth:    AuthBearer,
	}
}

func list(t *testing.T, s Store) Collections {
	t.Helper()
	all, err := s.List()
	if err != nil {
		t.Fatal(err)
	}
	return all
}

func paths(all Collections) []string {
	found := []string{}
	for _, r := range all.Requests {
		found = append(found, r.Path)
	}
	return found
}

func TestKeepsWhatWasSaved(t *testing.T) {
	s := Store{filepath.Join(t.TempDir(), "collections")}
	if all := list(t, s); len(all.Requests) != 0 || len(all.Problems) != 0 {
		t.Fatalf("not empty: %+v", all)
	}

	want := example("List users!")
	saved, err := s.Create("users", want)
	if err != nil {
		t.Fatal(err)
	}
	if saved.Path != "users/list-users.yaml" || saved.Folder != "users" {
		t.Fatalf("saved at %+v", saved)
	}
	all := list(t, s)
	if len(all.Requests) != 1 || !reflect.DeepEqual(all.Requests[0].Request, want) {
		t.Fatalf("got %+v, want %+v", all.Requests, want)
	}
	if !slices.Equal(all.Folders, []string{"users"}) {
		t.Errorf("folders %v", all.Folders)
	}
}

func TestNeverWritesOverAnotherRequest(t *testing.T) {
	s := Store{t.TempDir()}
	for range 2 {
		if _, err := s.Create("", example("Ping")); err != nil {
			t.Fatal(err)
		}
	}
	other, err := s.Create("", example("Other"))
	if err != nil {
		t.Fatal(err)
	}
	renamed, err := s.Rename(other.Path, "ping")
	if err != nil {
		t.Fatal(err)
	}
	if renamed.Path != "ping-3.yaml" {
		t.Errorf("renamed to %s", renamed.Path)
	}
	want := []string{"ping-2.yaml", "ping-3.yaml", "ping.yaml"}
	got := paths(list(t, s))
	slices.Sort(got)
	if !slices.Equal(got, want) {
		t.Errorf("files %v, want %v", got, want)
	}
}

func TestRenameAndUpdate(t *testing.T) {
	s := Store{t.TempDir()}
	saved, err := s.Create("a", example("Old"))
	if err != nil {
		t.Fatal(err)
	}
	saved, err = s.Rename(saved.Path, "  New name ")
	if err != nil {
		t.Fatal(err)
	}
	if saved.Path != "a/new-name.yaml" || saved.Request.Name != "New name" {
		t.Fatalf("renamed to %+v", saved)
	}
	// a change of capitals keeps the file
	if again, err := s.Rename(saved.Path, "NEW NAME"); err != nil || again.Path != saved.Path {
		t.Fatalf("%+v, %v", again, err)
	}

	changed := example("ignored")
	changed.URL = "http://localhost"
	if _, err := s.Update(saved.Path, changed); err != nil {
		t.Fatal(err)
	}
	all := list(t, s)
	if len(all.Requests) != 1 || all.Requests[0].Request.URL != changed.URL || all.Requests[0].Request.Name != "NEW NAME" {
		t.Errorf("got %+v", all.Requests)
	}
}

func TestDeleteRemovesAFolderOnceEmpty(t *testing.T) {
	s := Store{t.TempDir()}
	for _, name := range []string{"one", "two"} {
		if _, err := s.Create("f", example(name)); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.Delete("f/one.yaml"); err != nil {
		t.Fatal(err)
	}
	if all := list(t, s); !slices.Equal(paths(all), []string{"f/two.yaml"}) || len(all.Folders) != 1 {
		t.Fatalf("after one: %+v", all)
	}
	if err := s.Delete("f/two.yaml"); err != nil {
		t.Fatal(err)
	}
	if all := list(t, s); len(all.Requests) != 0 || len(all.Folders) != 0 {
		t.Fatalf("after both: %+v", all)
	}
}

func TestMoveBetweenFolders(t *testing.T) {
	s := Store{t.TempDir()}
	saved, err := s.Create("a", example("Ping"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Create("", example("Ping")); err != nil {
		t.Fatal(err)
	}

	// to the top, where the name is taken; the folder left empty goes
	moved, err := s.Move(saved.Path, "")
	if err != nil {
		t.Fatal(err)
	}
	if moved.Path != "ping-2.yaml" || moved.Folder != "" {
		t.Fatalf("moved to %+v", moved)
	}
	if all := list(t, s); len(all.Folders) != 0 || len(all.Requests) != 2 {
		t.Fatalf("after: %+v", all)
	}

	moved, err = s.Move(moved.Path, "b")
	if err != nil || moved.Path != "b/ping.yaml" {
		t.Fatalf("%+v, %v", moved, err)
	}
	if same, err := s.Move(moved.Path, "b"); err != nil || same.Path != moved.Path {
		t.Fatalf("%+v, %v", same, err)
	}
	if _, err := s.Move(moved.Path, "../out"); err == nil {
		t.Error("moved outside")
	}
}

func TestRenameFolder(t *testing.T) {
	s := Store{t.TempDir()}
	for _, folder := range []string{"a", "b"} {
		if _, err := s.Create(folder, example("x")); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"b", "../c", ""} {
		if _, err := s.RenameFolder("a", name); err == nil {
			t.Errorf("renamed to %q", name)
		}
	}
	for _, name := range []string{"A", "c"} {
		old := list(t, s).Folders[0]
		if _, err := s.RenameFolder(old, name); err != nil {
			t.Fatal(err)
		}
	}
	got := paths(list(t, s))
	slices.Sort(got)
	if !slices.Equal(got, []string{"b/x.yaml", "c/x.yaml"}) {
		t.Errorf("files %v", got)
	}
}

func TestDeleteFolderKeepsWhatIsNotARequest(t *testing.T) {
	s := Store{t.TempDir()}
	for _, folder := range []string{"plain", "mixed"} {
		if _, err := s.Create(folder, example("x")); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"plain/.DS_Store", "mixed/notes.txt"} {
		if err := os.WriteFile(filepath.Join(s.Dir, name), nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"..", ".", "", "plain/x.yaml"} {
		if err := s.DeleteFolder(name); err == nil {
			t.Errorf("deleted %q", name)
		}
	}
	for _, folder := range []string{"plain", "mixed"} {
		if err := s.DeleteFolder(folder); err != nil {
			t.Fatal(err)
		}
	}
	all := list(t, s)
	if len(all.Requests) != 0 || !slices.Equal(all.Folders, []string{"mixed"}) {
		t.Errorf("left %+v", all)
	}
	if _, err := os.Stat(filepath.Join(s.Dir, "mixed", "notes.txt")); err != nil {
		t.Error(err)
	}
}

func TestStaysInsideItsFolder(t *testing.T) {
	outside := t.TempDir()
	s := Store{filepath.Join(outside, "collections")}
	for _, folder := range []string{"..", "../x", "a/b", `a\b`, ".git", "con"} {
		if _, err := s.Create(folder, example("x")); err == nil {
			t.Errorf("created in %q", folder)
		}
	}
	if err := os.WriteFile(filepath.Join(outside, "secret.yaml"), []byte("version: 1\nname: s\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := s.Delete("../secret.yaml"); err == nil {
		t.Error("deleted a file outside")
	}
	if _, err := s.Rename("../secret.yaml", "taken"); err == nil {
		t.Error("renamed a file outside")
	}
	if _, err := s.Update("../secret.yaml", example("x")); err == nil {
		t.Error("wrote a file outside")
	}
}

func TestReportsAFileItCannotRead(t *testing.T) {
	s := Store{t.TempDir()}
	if _, err := s.Create("", example("Good")); err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{"broken.yaml": "{", "newer.yaml": "version: 2\nname: n\n"} {
		if err := os.WriteFile(filepath.Join(s.Dir, name), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	all := list(t, s)
	if len(all.Requests) != 1 || len(all.Problems) != 2 {
		t.Errorf("requests %v, problems %v", paths(all), all.Problems)
	}
}

func TestWritesNoToken(t *testing.T) {
	s := Store{t.TempDir()}
	saved, err := s.Create("", example("x"))
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(s.Dir, saved.Path))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), "version: 1\n") || strings.Contains(string(data), "token") {
		t.Errorf("file:\n%s", data)
	}
}
