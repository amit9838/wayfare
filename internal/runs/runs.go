// Package runs keeps the summaries of past runs, one JSON file for each
// collection, and writes a run as a report. It knows nothing about the app.
package runs

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"strings"

	"wayfare/internal/runner"
	"wayfare/internal/script"
)

const (
	// version is written in every file, so that a later format can be told apart.
	version   = 1
	extension = ".json"

	// Max is how many runs a collection keeps.
	Max = 50
)

// Test is one test of a step, as it ended.
type Test struct {
	Name    string `json:"name"`
	Passed  bool   `json:"passed"`
	Skipped bool   `json:"skipped"`
	Error   string `json:"error"`
}

// Step is one request of one iteration. It keeps no URL, headers or body: what
// was sent may hold keys.
type Step struct {
	Index     int          `json:"index"`
	Iteration int          `json:"iteration"`
	Name      string       `json:"name"`
	Method    string       `json:"method"`
	Path      string       `json:"path"`
	State     runner.State `json:"state"`
	Status    int          `json:"status"` // 0 if no response came
	Line      string       `json:"line"`
	Duration  float64      `json:"duration"` // milliseconds
	Size      int64        `json:"size"`
	// Failure is what stopped it before its tests: the title of a failure to
	// send, or a script's error. A failure's message is left out, as it may
	// quote the address with a key in it.
	Failure string `json:"failure"`
	Tests   []Test `json:"tests"`
}

// Run is a run as it is kept.
type Run struct {
	// Number counts the runs of a collection, from 1.
	Number int `json:"number"`
	// At is when it started, in milliseconds since 1970.
	At            int64          `json:"at"`
	Folder        string         `json:"folder"`      // empty for the whole collection
	Environment   string         `json:"environment"` // its name, empty for none
	Iterations    int            `json:"iterations"`
	Delay         int            `json:"delay"`
	StopOnFailure bool           `json:"stopOnFailure"`
	KeepVariables bool           `json:"keepVariables"`
	Summary       runner.Summary `json:"summary"`
	Steps         []Step         `json:"steps"`
}

// StepOf keeps of a step what a summary needs.
func StepOf(step runner.Step, item runner.Item) Step {
	kept := Step{Index: step.Index, Iteration: step.Iteration, Name: item.Name, Method: item.Request.Method, Path: item.Path, State: step.State, Tests: []Test{}}
	if step.Error != "" {
		kept.Failure = "Could not be tried"
	}
	o := step.Outcome
	if o == nil {
		return kept
	}
	kept.Status, kept.Line, kept.Duration, kept.Size = o.Response.Status, o.Response.Line, o.Response.Duration, o.Response.Size
	if o.Response.Failure != nil {
		kept.Failure = o.Response.Failure.Title
	}
	for _, result := range []*script.Result{o.Pre, o.Tests} {
		if result == nil {
			continue
		}
		if result.Error != "" && kept.Failure == "" {
			kept.Failure = "The script failed: " + result.Error
		}
		for _, t := range result.Tests {
			kept.Tests = append(kept.Tests, Test{t.Name, t.Passed, t.Skipped, t.Error})
		}
	}
	return kept
}

type file struct {
	Version int   `json:"version"`
	Runs    []Run `json:"runs"` // the newest first
}

// Store keeps the runs in a folder that only the user can read.
type Store struct {
	Dir string
}

func (s Store) open() (*os.Root, error) {
	if err := os.MkdirAll(s.Dir, 0o700); err != nil {
		return nil, fmt.Errorf("create the runs folder: %w", err)
	}
	return os.OpenRoot(s.Dir)
}

func fileOf(collection string) (string, error) {
	if collection == "" || strings.ContainsAny(collection, `/\`) {
		return "", fmt.Errorf("%q is not a collection", collection)
	}
	return collection + extension, nil
}

// List returns a collection's runs, the newest first.
func (s Store) List(collection string) ([]Run, error) {
	name, err := fileOf(collection)
	if err != nil {
		return nil, err
	}
	root, err := s.open()
	if err != nil {
		return nil, err
	}
	defer root.Close()
	data, err := root.ReadFile(name)
	if errors.Is(err, fs.ErrNotExist) {
		return []Run{}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read the runs: %w", err)
	}
	var f file
	if err := json.Unmarshal(data, &f); err != nil {
		return nil, fmt.Errorf("read the runs: %w", err)
	}
	if f.Version != version {
		return nil, fmt.Errorf("unsupported runs version %d", f.Version)
	}
	if f.Runs == nil {
		f.Runs = []Run{}
	}
	return f.Runs, nil
}

// Get returns one run by its number.
func (s Store) Get(collection string, number int) (Run, error) {
	all, err := s.List(collection)
	if err != nil {
		return Run{}, err
	}
	for _, run := range all {
		if run.Number == number {
			return run, nil
		}
	}
	return Run{}, fmt.Errorf("run %d is no longer kept", number)
}

// Add keeps a run, numbered after the newest, and drops the oldest past Max.
func (s Store) Add(collection string, run Run) (Run, error) {
	all, err := s.List(collection)
	if err != nil {
		return Run{}, err
	}
	run.Number = 1
	if len(all) > 0 {
		run.Number = all[0].Number + 1
	}
	all = append([]Run{run}, all...)
	return run, s.write(collection, all[:min(len(all), Max)])
}

// Clear forgets a collection's runs, even if they cannot be read.
func (s Store) Clear(collection string) error {
	name, err := fileOf(collection)
	if err != nil {
		return err
	}
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if err := root.Remove(name); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("clear the runs: %w", err)
	}
	return nil
}

// Rename moves the runs of a collection that has been renamed.
func (s Store) Rename(from, to string) error {
	old, err := fileOf(from)
	if err != nil {
		return err
	}
	next, err := fileOf(to)
	if err != nil {
		return err
	}
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if err := root.Rename(old, next); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("move the runs: %w", err)
	}
	return nil
}

// write replaces the file in one step, so that a crash cannot leave half of it.
func (s Store) write(collection string, all []Run) error {
	name, err := fileOf(collection)
	if err != nil {
		return err
	}
	data, err := json.Marshal(file{version, all})
	if err != nil {
		return fmt.Errorf("encode the runs: %w", err)
	}
	root, err := s.open()
	if err != nil {
		return err
	}
	defer root.Close()
	temp := name + ".tmp"
	if err := root.WriteFile(temp, data, 0o600); err != nil {
		return fmt.Errorf("write the runs: %w", err)
	}
	if err := root.Rename(temp, name); err != nil {
		return fmt.Errorf("replace the runs: %w", err)
	}
	return nil
}
