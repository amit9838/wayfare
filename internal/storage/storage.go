// Package storage keeps saved requests as YAML files, one each, in a folder the
// user owns. It knows nothing about the app.
package storage

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"slices"
	"strings"
	"unicode"

	"go.yaml.in/yaml/v3"
)

const (
	// version is written in every file, so that a later format can be told apart.
	version   = 1
	extension = ".yaml"
	maxName   = 60 // runes of a request's name that go into its file name
	maxFile   = 10 << 20
)

type file struct {
	Version int `yaml:"version"`
	Request `yaml:",inline"`
}

// Saved is a request and where it is kept.
type Saved struct {
	// Path is relative to the collections folder, with forward slashes.
	Path    string  `json:"path"`
	Folder  string  `json:"folder"` // empty at the top
	Request Request `json:"request"`
}

// Collections is everything that has been saved.
type Collections struct {
	Dir      string   `json:"dir"`
	Folders  []string `json:"folders"`
	Requests []Saved  `json:"requests"`
	// Problems names the files that could not be read.
	Problems []string `json:"problems"`
}

// Store reads and writes the files under Dir. Everything goes through os.Root,
// so that no path or link can lead outside it.
type Store struct {
	Dir string
}

func (s Store) open() (*os.Root, error) {
	if err := os.MkdirAll(s.Dir, 0o700); err != nil {
		return nil, fmt.Errorf("create collections folder: %w", err)
	}
	return os.OpenRoot(s.Dir)
}

// List returns the saved requests, those in folders one level down included. A
// file that cannot be read is reported and does not hide the others.
func (s Store) List() (Collections, error) {
	all := Collections{Dir: s.Dir, Folders: []string{}, Requests: []Saved{}, Problems: []string{}}
	root, err := s.open()
	if err != nil {
		return all, err
	}
	defer root.Close()

	var read func(folder string) error
	read = func(folder string) error {
		entries, err := fs.ReadDir(root.FS(), path.Join(".", folder))
		if err != nil {
			return fmt.Errorf("list requests: %w", err)
		}
		for _, entry := range entries {
			name := entry.Name()
			switch {
			case strings.HasPrefix(name, "."):
			case entry.IsDir() && folder == "":
				all.Folders = append(all.Folders, name)
				if err := read(name); err != nil {
					all.Problems = append(all.Problems, fmt.Sprintf("%s: %v", name, err))
				}
			case entry.Type().IsRegular() && strings.HasSuffix(name, extension):
				at := path.Join(folder, name)
				request, err := load(root, at)
				if err != nil {
					all.Problems = append(all.Problems, fmt.Sprintf("%s: %v", at, err))
					continue
				}
				all.Requests = append(all.Requests, Saved{at, folder, request})
			}
		}
		return nil
	}
	if err := read(""); err != nil {
		return all, err
	}
	slices.SortStableFunc(all.Requests, func(a, b Saved) int {
		return strings.Compare(strings.ToLower(a.Request.Name), strings.ToLower(b.Request.Name))
	})
	return all, nil
}

// Create saves a new request in a folder, made if need be; "" is the top.
func (s Store) Create(folder string, r Request) (Saved, error) {
	folder = strings.TrimSpace(folder)
	if folder != "" {
		if err := checkFolder(folder); err != nil {
			return Saved{}, err
		}
	}
	if err := clean(&r); err != nil {
		return Saved{}, err
	}
	root, err := s.open()
	if err != nil {
		return Saved{}, err
	}
	defer root.Close()

	if folder != "" {
		if err := root.MkdirAll(folder, 0o700); err != nil {
			return Saved{}, fmt.Errorf("create folder: %w", err)
		}
	}
	at, err := freePath(root, folder, r.Name)
	if err != nil {
		return Saved{}, err
	}
	return Saved{at, folder, r}, write(root, at, r)
}

// Update writes over a saved request, keeping its name and its place.
func (s Store) Update(at string, r Request) (Saved, error) {
	root, err := s.open()
	if err != nil {
		return Saved{}, err
	}
	defer root.Close()

	old, err := load(root, at)
	if err != nil {
		return Saved{}, fmt.Errorf("%s: %w", at, err)
	}
	r.Name = old.Name
	if err := clean(&r); err != nil {
		return Saved{}, err
	}
	return Saved{at, folderOf(at), r}, write(root, at, r)
}

// Rename changes a saved request's name, and its file's name to match.
func (s Store) Rename(at, name string) (Saved, error) {
	root, err := s.open()
	if err != nil {
		return Saved{}, err
	}
	defer root.Close()

	r, err := load(root, at)
	if err != nil {
		return Saved{}, fmt.Errorf("%s: %w", at, err)
	}
	r.Name = name
	if err := clean(&r); err != nil {
		return Saved{}, err
	}
	folder := folderOf(at)
	next := at
	// Only a change that shows in the file name moves the file.
	if slug(r.Name)+extension != path.Base(at) {
		if next, err = freePath(root, folder, r.Name); err != nil {
			return Saved{}, err
		}
	}
	if err := write(root, next, r); err != nil {
		return Saved{}, err
	}
	if next != at {
		if err := root.Remove(at); err != nil {
			return Saved{}, fmt.Errorf("remove the old file: %w", err)
		}
	}
	return Saved{next, folder, r}, nil
}

// Move puts a saved request in another folder, made if need be; "" is the top. A
// folder that is left empty is removed.
func (s Store) Move(at, folder string) (Saved, error) {
	folder = strings.TrimSpace(folder)
	if folder != "" {
		if err := checkFolder(folder); err != nil {
			return Saved{}, err
		}
	}
	root, err := s.open()
	if err != nil {
		return Saved{}, err
	}
	defer root.Close()

	r, err := load(root, at)
	if err != nil {
		return Saved{}, fmt.Errorf("%s: %w", at, err)
	}
	old := folderOf(at)
	if folder == old {
		return Saved{at, old, r}, nil
	}
	if folder != "" {
		if err := root.MkdirAll(folder, 0o700); err != nil {
			return Saved{}, fmt.Errorf("create folder: %w", err)
		}
	}
	next, err := freePath(root, folder, r.Name)
	if err != nil {
		return Saved{}, err
	}
	// the file itself moves, so that what is in it is not rewritten
	if err := root.Rename(at, next); err != nil {
		return Saved{}, fmt.Errorf("move request: %w", err)
	}
	if old != "" {
		_ = root.Remove(old) // fails, as it should, while anything else is in there
	}
	return Saved{next, folder, r}, nil
}

// Delete removes a saved request, and its folder if that leaves it empty.
func (s Store) Delete(at string) error {
	if !strings.HasSuffix(at, extension) {
		return fmt.Errorf("%s: not a request file", at)
	}
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()

	if err := root.Remove(at); err != nil {
		return fmt.Errorf("delete request: %w", err)
	}
	if folder := folderOf(at); folder != "" {
		// fails, as it should, while anything else is in there
		_ = root.Remove(folder)
	}
	return nil
}

// RenameFolder renames a folder, which must not take another's name.
func (s Store) RenameFolder(old, name string) (string, error) {
	name = strings.TrimSpace(name)
	if err := checkFolder(name); err != nil {
		return "", err
	}
	root, err := s.open()
	if err != nil {
		return "", err
	}
	defer root.Close()

	was, err := folderInfo(root, old)
	if err != nil {
		return "", err
	}
	// Where capitals do not count, a change of them finds the folder itself.
	if taken, err := root.Lstat(name); err == nil && !os.SameFile(was, taken) {
		return "", fmt.Errorf("there is already a folder or file named %q", name)
	} else if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return "", fmt.Errorf("check %s: %w", name, err)
	}
	if err := root.Rename(old, name); err != nil {
		return "", fmt.Errorf("rename folder: %w", err)
	}
	return name, nil
}

// DeleteFolder removes the request files in a folder, and then the folder, unless
// the user keeps something else in it.
func (s Store) DeleteFolder(name string) error {
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()

	if _, err := folderInfo(root, name); err != nil {
		return err
	}
	entries, err := fs.ReadDir(root.FS(), name)
	if err != nil {
		return fmt.Errorf("list folder: %w", err)
	}
	others := false
	for _, entry := range entries {
		file := entry.Name()
		request := entry.Type().IsRegular() && strings.HasSuffix(file, extension) && !strings.HasPrefix(file, ".")
		// .DS_Store is the Mac's own, and would keep every folder alive
		if !request && file != ".DS_Store" {
			others = true
			continue
		}
		if err := root.Remove(path.Join(name, file)); err != nil {
			return fmt.Errorf("delete %s: %w", file, err)
		}
	}
	if others {
		return nil
	}
	if err := root.Remove(name); err != nil {
		return fmt.Errorf("delete folder: %w", err)
	}
	return nil
}

// folderInfo finds a folder of the collections: one level down, and no link.
func folderInfo(root *os.Root, name string) (fs.FileInfo, error) {
	if strings.ContainsAny(name, `/\`) || strings.HasPrefix(name, ".") {
		return nil, fmt.Errorf("%q is not a folder here", name)
	}
	info, err := root.Lstat(name)
	if err != nil {
		return nil, fmt.Errorf("find folder: %w", err)
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("%q is not a folder", name)
	}
	return info, nil
}

func folderOf(at string) string {
	if dir := path.Dir(at); dir != "." {
		return dir
	}
	return ""
}

func clean(r *Request) error {
	r.Name = strings.TrimSpace(r.Name)
	if r.Name == "" {
		return errors.New("enter a name")
	}
	return nil
}

// checkFolder refuses names that some system cannot use for a folder.
func checkFolder(name string) error {
	if strings.ContainsAny(name, `/\:*?"<>|`) || strings.ContainsFunc(name, unicode.IsControl) ||
		strings.HasPrefix(name, ".") || strings.HasSuffix(name, ".") || reserved(name) {
		return fmt.Errorf("%q cannot be used as a folder name", name)
	}
	return nil
}

// reserved says that Windows keeps the name for a device.
func reserved(name string) bool {
	base, _, _ := strings.Cut(strings.ToLower(name), ".")
	switch base {
	case "con", "prn", "aux", "nul":
		return true
	}
	return len(base) == 4 && (strings.HasPrefix(base, "com") || strings.HasPrefix(base, "lpt")) && unicode.IsDigit(rune(base[3]))
}

// slug turns a request's name into a file name: "List users!" is "list-users".
func slug(name string) string {
	words := strings.FieldsFunc(strings.ToLower(name), func(c rune) bool {
		return !unicode.IsLetter(c) && !unicode.IsDigit(c) && !unicode.IsMark(c)
	})
	runes := []rune(strings.Join(words, "-"))
	s := strings.Trim(string(runes[:min(len(runes), maxName)]), "-")
	switch {
	case s == "":
		return "request"
	case reserved(s):
		return s + "-request"
	}
	return s
}

// freePath finds a file name that is not taken: list.yaml, then list-2.yaml.
func freePath(root *os.Root, folder, name string) (string, error) {
	base := slug(name)
	for n := 1; ; n++ {
		candidate := base
		if n > 1 {
			candidate = fmt.Sprintf("%s-%d", base, n)
		}
		at := path.Join(folder, candidate+extension)
		_, err := root.Lstat(at)
		if errors.Is(err, fs.ErrNotExist) {
			return at, nil
		}
		if err != nil {
			return "", fmt.Errorf("check %s: %w", at, err)
		}
	}
}

func load(root *os.Root, at string) (Request, error) {
	info, err := root.Stat(at)
	if err != nil {
		return Request{}, err
	}
	if !info.Mode().IsRegular() || info.Size() > maxFile {
		return Request{}, errors.New("not a request file")
	}
	data, err := root.ReadFile(at)
	if err != nil {
		return Request{}, err
	}
	var f file
	if err := yaml.Unmarshal(data, &f); err != nil {
		return Request{}, err
	}
	if f.Version != version {
		return Request{}, fmt.Errorf("unsupported version %d", f.Version)
	}
	return f.Request, nil
}

// write replaces the file in one step, so that a crash cannot leave half of it.
func write(root *os.Root, at string, r Request) error {
	var data bytes.Buffer
	encoder := yaml.NewEncoder(&data)
	encoder.SetIndent(2)
	if err := encoder.Encode(file{version, r}); err != nil {
		return fmt.Errorf("encode request: %w", err)
	}
	if err := encoder.Close(); err != nil {
		return fmt.Errorf("encode request: %w", err)
	}
	temp := at + ".tmp"
	if err := root.WriteFile(temp, data.Bytes(), 0o600); err != nil {
		return fmt.Errorf("write request: %w", err)
	}
	if err := root.Rename(temp, at); err != nil {
		return fmt.Errorf("replace request: %w", err)
	}
	return nil
}
