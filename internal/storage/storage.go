// Package storage keeps saved requests as YAML files, one each, in a folder the
// user owns: collection/request.yaml, or collection/folder/request.yaml. It knows
// nothing about the app.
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

	// DefaultCollection is made when there is none, so that there is always one.
	DefaultCollection = "My Collection"
)

type file struct {
	Version int `yaml:"version"`
	Request `yaml:",inline"`
}

// Saved is a request and where it is kept.
type Saved struct {
	// Path is relative to the collections folder, with forward slashes.
	Path       string  `json:"path"`
	Collection string  `json:"collection"`
	Folder     string  `json:"folder"` // its name; empty at the collection's top
	Request    Request `json:"request"`
}

// Collection is a collection and the folders in it.
type Collection struct {
	Name    string   `json:"name"`
	Folders []string `json:"folders"`
}

// Library is everything that has been saved.
type Library struct {
	Dir         string       `json:"dir"`
	Collections []Collection `json:"collections"`
	Requests    []Saved      `json:"requests"`
	// Problems names the files that could not be read.
	Problems []string `json:"problems"`
}

func savedAt(at string, r Request) Saved {
	parts := strings.Split(at, "/")
	s := Saved{Path: at, Collection: parts[0], Request: r}
	if len(parts) == 3 {
		s.Folder = parts[1]
	}
	return s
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

// List returns the saved requests. A file that cannot be read is reported and
// does not hide the others.
func (s Store) List() (Library, error) {
	all := Library{Dir: s.Dir, Collections: []Collection{}, Requests: []Saved{}, Problems: []string{}}
	root, err := s.open()
	if err != nil {
		return all, err
	}
	defer root.Close()

	// read takes in the requests of one directory and returns the folders in it.
	read := func(dir string) ([]string, error) {
		folders := []string{}
		entries, err := fs.ReadDir(root.FS(), dir)
		if err != nil {
			return folders, fmt.Errorf("list requests: %w", err)
		}
		for _, entry := range entries {
			name := entry.Name()
			switch {
			case strings.HasPrefix(name, "."):
			case entry.IsDir():
				folders = append(folders, name)
			case dir != "." && entry.Type().IsRegular() && strings.HasSuffix(name, extension):
				at := path.Join(dir, name)
				request, err := load(root, at)
				if err != nil {
					all.Problems = append(all.Problems, fmt.Sprintf("%s: %v", at, err))
					continue
				}
				all.Requests = append(all.Requests, savedAt(at, request))
			}
		}
		return folders, nil
	}

	names, err := read(".")
	if err != nil {
		return all, err
	}
	if len(names) == 0 {
		if err := root.Mkdir(DefaultCollection, 0o700); err != nil {
			return all, fmt.Errorf("create collection: %w", err)
		}
		names = []string{DefaultCollection}
	}
	for _, name := range names {
		folders, err := read(name)
		if err != nil {
			all.Problems = append(all.Problems, fmt.Sprintf("%s: %v", name, err))
		}
		for _, folder := range folders {
			if _, err := read(path.Join(name, folder)); err != nil {
				all.Problems = append(all.Problems, fmt.Sprintf("%s/%s: %v", name, folder, err))
			}
		}
		all.Collections = append(all.Collections, Collection{name, folders})
	}
	slices.SortStableFunc(all.Requests, func(a, b Saved) int {
		return strings.Compare(strings.ToLower(a.Request.Name), strings.ToLower(b.Request.Name))
	})
	return all, nil
}

// CreateCollection makes an empty collection and returns its name.
func (s Store) CreateCollection(name string) (string, error) {
	name = strings.TrimSpace(name)
	if err := checkFolder(name); err != nil {
		return "", err
	}
	root, err := s.open()
	if err != nil {
		return "", err
	}
	defer root.Close()
	return name, makeNew(root, name, name)
}

// CreateFolder makes an empty folder in a collection.
func (s Store) CreateFolder(collection, name string) error {
	name = strings.TrimSpace(name)
	if err := checkFolder(name); err != nil {
		return err
	}
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if _, err := dirInfo(root, collection, 1); err != nil {
		return err
	}
	return makeNew(root, path.Join(collection, name), name)
}

// makeNew makes a directory that must not be there yet.
func makeNew(root *os.Root, at, name string) error {
	err := root.Mkdir(at, 0o700)
	if errors.Is(err, fs.ErrExist) {
		return fmt.Errorf("there is already a folder or file named %q", name)
	}
	if err != nil {
		return fmt.Errorf("create %q: %w", name, err)
	}
	return nil
}

// destination is the directory for a request: in a collection, which must exist,
// and in a folder of it, made if need be, or "" for the collection's top.
func destination(root *os.Root, collection, folder string) (string, error) {
	if _, err := dirInfo(root, collection, 1); err != nil {
		return "", err
	}
	folder = strings.TrimSpace(folder)
	if folder == "" {
		return collection, nil
	}
	if err := checkFolder(folder); err != nil {
		return "", err
	}
	dir := path.Join(collection, folder)
	if err := root.MkdirAll(dir, 0o700); err != nil {
		return "", fmt.Errorf("create folder: %w", err)
	}
	return dir, nil
}

// Create saves a new request in a collection, in a folder of it or at its top.
func (s Store) Create(collection, folder string, r Request) (Saved, error) {
	if err := clean(&r); err != nil {
		return Saved{}, err
	}
	root, err := s.open()
	if err != nil {
		return Saved{}, err
	}
	defer root.Close()

	dir, err := destination(root, collection, folder)
	if err != nil {
		return Saved{}, err
	}
	at, err := freePath(root, dir, r.Name)
	if err != nil {
		return Saved{}, err
	}
	return savedAt(at, r), write(root, at, r)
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
	return savedAt(at, r), write(root, at, r)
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
	next := at
	// Only a change that shows in the file name moves the file.
	if slug(r.Name)+extension != path.Base(at) {
		if next, err = freePath(root, path.Dir(at), r.Name); err != nil {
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
	return savedAt(next, r), nil
}

// Move puts a saved request in another folder of its collection, made if need
// be; "" is the collection's top.
func (s Store) Move(at, folder string) (Saved, error) {
	root, err := s.open()
	if err != nil {
		return Saved{}, err
	}
	defer root.Close()

	r, err := load(root, at)
	if err != nil {
		return Saved{}, fmt.Errorf("%s: %w", at, err)
	}
	dir, err := destination(root, savedAt(at, r).Collection, folder)
	if err != nil {
		return Saved{}, err
	}
	if dir == path.Dir(at) {
		return savedAt(at, r), nil
	}
	next, err := freePath(root, dir, r.Name)
	if err != nil {
		return Saved{}, err
	}
	// the file itself moves, so that what is in it is not rewritten
	if err := root.Rename(at, next); err != nil {
		return Saved{}, fmt.Errorf("move request: %w", err)
	}
	return savedAt(next, r), nil
}

// Delete removes a saved request.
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
	return nil
}

// RenameCollection renames a collection and returns its new name. It must not
// take another's.
func (s Store) RenameCollection(old, name string) (string, error) {
	return s.renameDir(old, name, 1)
}

// RenameFolder renames a folder, given as collection/folder, and returns its new
// path. It must not take another's name.
func (s Store) RenameFolder(old, name string) (string, error) {
	return s.renameDir(old, name, 2)
}

func (s Store) renameDir(old, name string, depth int) (string, error) {
	name = strings.TrimSpace(name)
	if err := checkFolder(name); err != nil {
		return "", err
	}
	root, err := s.open()
	if err != nil {
		return "", err
	}
	defer root.Close()

	was, err := dirInfo(root, old, depth)
	if err != nil {
		return "", err
	}
	next := path.Join(path.Dir(old), name)
	// Where capitals do not count, a change of them finds the folder itself.
	if taken, err := root.Lstat(next); err == nil && !os.SameFile(was, taken) {
		return "", fmt.Errorf("there is already a folder or file named %q", name)
	} else if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return "", fmt.Errorf("check %s: %w", name, err)
	}
	if err := root.Rename(old, next); err != nil {
		return "", fmt.Errorf("rename folder: %w", err)
	}
	return next, nil
}

// DeleteCollection removes the request files in a collection and its folders,
// and then the directories, unless the user keeps something else in them.
func (s Store) DeleteCollection(name string) error {
	return s.deleteDir(name, 1)
}

// DeleteFolder removes the request files in a folder, and then the folder, unless
// the user keeps something else in it.
func (s Store) DeleteFolder(name string) error {
	return s.deleteDir(name, 2)
}

func (s Store) deleteDir(name string, depth int) error {
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()

	if _, err := dirInfo(root, name, depth); err != nil {
		return err
	}
	// a collection has one level of folders under it, a folder none
	_, err = removeRequests(root, name, 2-depth)
	return err
}

// removeRequests deletes the request files in a directory and the levels of
// folders under it, and says whether the directory could go too.
func removeRequests(root *os.Root, dir string, levels int) (bool, error) {
	entries, err := fs.ReadDir(root.FS(), dir)
	if err != nil {
		return false, fmt.Errorf("list folder: %w", err)
	}
	others := false
	for _, entry := range entries {
		file := entry.Name()
		hidden := strings.HasPrefix(file, ".")
		if entry.IsDir() && !hidden && levels > 0 {
			gone, err := removeRequests(root, path.Join(dir, file), levels-1)
			if err != nil {
				return false, err
			}
			others = others || !gone
			continue
		}
		request := entry.Type().IsRegular() && strings.HasSuffix(file, extension) && !hidden
		// .DS_Store is the Mac's own, and would keep every folder alive
		if !request && file != ".DS_Store" {
			others = true
			continue
		}
		if err := root.Remove(path.Join(dir, file)); err != nil {
			return false, fmt.Errorf("delete %s: %w", file, err)
		}
	}
	if others {
		return false, nil
	}
	if err := root.Remove(dir); err != nil {
		return false, fmt.Errorf("delete folder: %w", err)
	}
	return true, nil
}

// dirInfo finds a collection (one deep) or a folder (two deep), which must be a
// directory of its own and no link.
func dirInfo(root *os.Root, at string, depth int) (fs.FileInfo, error) {
	parts := strings.Split(at, "/")
	if len(parts) != depth || slices.ContainsFunc(parts, func(part string) bool {
		return part == "" || strings.HasPrefix(part, ".") || strings.Contains(part, `\`)
	}) {
		return nil, fmt.Errorf("%q is not a folder here", at)
	}
	info, err := root.Lstat(at)
	if err != nil {
		return nil, fmt.Errorf("find %q: %w", at, err)
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("%q is not a folder", at)
	}
	return info, nil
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
