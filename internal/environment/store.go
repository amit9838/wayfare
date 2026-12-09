// Package environment keeps named sets of variables as YAML files, one each. It
// knows nothing about the app.
package environment

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"slices"
	"strconv"
	"strings"
	"unicode"

	"go.yaml.in/yaml/v3"
)

const (
	// version is written in every file, so that a later format can be told apart.
	version   = 1
	extension = ".yaml"
	maxName   = 60 // runes of a name that go into its file name
)

// Variable is a name and what stands for it.
type Variable struct {
	Key   string `json:"key" yaml:"key"`
	Value string `json:"value" yaml:"value,omitempty"`
	Off   bool   `json:"off" yaml:"disabled,omitempty"`
	// Secret hides the value on screen and keeps it out of an export.
	Secret bool `json:"secret" yaml:"secret,omitempty"`
}

// Environment is one set of variables. Its ID is its file name, which stays
// when the environment is renamed.
type Environment struct {
	ID        string     `json:"id" yaml:"-"`
	Name      string     `json:"name" yaml:"name"`
	Variables []Variable `json:"variables" yaml:"variables,omitempty"`
}

// Values are the variables that are on, by name. A later one wins.
func (e Environment) Values() map[string]string {
	values := map[string]string{}
	for _, v := range e.Variables {
		if key := strings.TrimSpace(v.Key); key != "" && !v.Off {
			values[key] = v.Value
		}
	}
	return values
}

type file struct {
	Version     int `yaml:"version"`
	Environment `yaml:",inline"`
}

// Listing is every environment, and the files that could not be read.
type Listing struct {
	Environments []Environment `json:"environments"`
	Problems     []string      `json:"problems"`
}

// Store keeps the environments in a folder. They hold keys and passwords, so
// only the user can read them.
type Store struct {
	Dir string
}

func (s Store) open() (*os.Root, error) {
	if err := os.MkdirAll(s.Dir, 0o700); err != nil {
		return nil, fmt.Errorf("create the environments folder: %w", err)
	}
	return os.OpenRoot(s.Dir)
}

// List returns the environments in the order of their names.
func (s Store) List() (Listing, error) {
	list := Listing{Environments: []Environment{}, Problems: []string{}}
	root, err := s.open()
	if err != nil {
		return list, err
	}
	defer root.Close()
	entries, err := fs.ReadDir(root.FS(), ".")
	if err != nil {
		return list, fmt.Errorf("read the environments folder: %w", err)
	}
	for _, entry := range entries {
		id, ok := strings.CutSuffix(entry.Name(), extension)
		if !ok || entry.IsDir() || strings.HasPrefix(id, ".") {
			continue
		}
		e, err := load(root, id)
		if err != nil {
			list.Problems = append(list.Problems, fmt.Sprintf("%s: %v", entry.Name(), err))
			continue
		}
		list.Environments = append(list.Environments, e)
	}
	slices.SortFunc(list.Environments, func(a, b Environment) int {
		return strings.Compare(strings.ToLower(a.Name), strings.ToLower(b.Name))
	})
	return list, nil
}

// Get returns one environment. An ID that is empty, or of one that is gone,
// gives an environment with no variables.
func (s Store) Get(id string) (Environment, error) {
	if id == "" {
		return Environment{}, nil
	}
	root, err := s.open()
	if err != nil {
		return Environment{}, err
	}
	defer root.Close()
	e, err := load(root, id)
	if errors.Is(err, fs.ErrNotExist) {
		return Environment{}, nil
	}
	if err != nil {
		return Environment{}, fmt.Errorf("read the environment %s: %w", id, err)
	}
	return e, nil
}

// Create makes an empty environment.
func (s Store) Create(name string) (Environment, error) {
	root, err := s.open()
	if err != nil {
		return Environment{}, err
	}
	defer root.Close()
	name, err = s.freeName(name, "")
	if err != nil {
		return Environment{}, err
	}
	base := slug(name)
	id := base
	for n := 2; ; n++ {
		_, err := root.Lstat(id + extension)
		if errors.Is(err, fs.ErrNotExist) {
			break
		}
		if err != nil {
			return Environment{}, fmt.Errorf("check %s: %w", id, err)
		}
		id = base + "-" + strconv.Itoa(n)
	}
	e := Environment{ID: id, Name: name, Variables: []Variable{}}
	return e, write(root, e)
}

// Add saves an environment that came from elsewhere. If its name is taken, or it
// has none, it is given one that is free.
func (s Store) Add(e Environment) (Environment, error) {
	list, err := s.List()
	if err != nil {
		return Environment{}, err
	}
	taken := func(name string) bool {
		return slices.ContainsFunc(list.Environments, func(other Environment) bool {
			return strings.EqualFold(other.Name, name)
		})
	}
	base := strings.TrimSpace(e.Name)
	if base == "" {
		base = "Imported"
	}
	name := base
	for n := 2; taken(name); n++ {
		name = base + " " + strconv.Itoa(n)
	}
	added, err := s.Create(name)
	if err != nil {
		return Environment{}, err
	}
	if e.Variables != nil {
		added.Variables = e.Variables
	}
	return added, s.Save(added)
}

// Save writes over an environment that exists, its name included.
func (s Store) Save(e Environment) error {
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if _, err := root.Lstat(e.ID + extension); err != nil {
		return fmt.Errorf("find the environment: %w", err)
	}
	if e.Name, err = s.freeName(e.Name, e.ID); err != nil {
		return err
	}
	return write(root, e)
}

// Delete removes an environment.
func (s Store) Delete(id string) error {
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if err := root.Remove(id + extension); err != nil {
		return fmt.Errorf("delete the environment: %w", err)
	}
	return nil
}

// freeName tidies a name, and refuses one that another environment has.
func (s Store) freeName(name, own string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", errors.New("enter a name")
	}
	list, err := s.List()
	if err != nil {
		return "", err
	}
	for _, e := range list.Environments {
		if e.ID != own && strings.EqualFold(e.Name, name) {
			return "", fmt.Errorf("there is already an environment called %q", e.Name)
		}
	}
	return name, nil
}

func load(root *os.Root, id string) (Environment, error) {
	data, err := root.ReadFile(id + extension)
	if err != nil {
		return Environment{}, err
	}
	var f file
	if err := yaml.Unmarshal(data, &f); err != nil {
		return Environment{}, err
	}
	if f.Version != version {
		return Environment{}, fmt.Errorf("unsupported version %d", f.Version)
	}
	f.ID = id
	if f.Variables == nil {
		f.Variables = []Variable{}
	}
	return f.Environment, nil
}

// write replaces the file in one step, so that a crash cannot leave half of it.
func write(root *os.Root, e Environment) error {
	data := bytes.Buffer{}
	encoder := yaml.NewEncoder(&data)
	encoder.SetIndent(2)
	if err := encoder.Encode(file{version, e}); err != nil {
		return fmt.Errorf("encode environment: %w", err)
	}
	if err := encoder.Close(); err != nil {
		return fmt.Errorf("encode environment: %w", err)
	}
	temp := e.ID + extension + ".tmp"
	if err := root.WriteFile(temp, data.Bytes(), 0o600); err != nil {
		return fmt.Errorf("write environment: %w", err)
	}
	if err := root.Rename(temp, e.ID+extension); err != nil {
		return fmt.Errorf("replace environment: %w", err)
	}
	return nil
}

// slug turns a name into a file name that every system accepts.
func slug(name string) string {
	words := strings.FieldsFunc(strings.ToLower(name), func(c rune) bool {
		return !unicode.IsLetter(c) && !unicode.IsDigit(c) && !unicode.IsMark(c)
	})
	runes := []rune(strings.Join(words, "-"))
	s := strings.Trim(string(runes[:min(len(runes), maxName)]), "-")
	// Windows keeps some names, such as "con", for devices
	if s == "" || len(s) <= 4 {
		return strings.Trim("env-"+s, "-")
	}
	return s
}
