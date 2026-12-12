package requests

import (
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"
	"sync"

	"wayfare/internal/core/engine"
	"wayfare/internal/core/script"
	"wayfare/internal/store/environment"
)

// Scripts are the two scripts of a request.
type Scripts struct {
	Pre   string `json:"pre"`   // run before the request is sent
	Tests string `json:"tests"` // run on the response
}

// Sent is what a send brought back: the response, and what each script found.
// A script that was not given, or not run, is nil.
type Sent struct {
	Response engine.Response `json:"response"`
	Pre      *script.Result  `json:"pre"`
	Tests    *script.Result  `json:"tests"`
}

// sessionVariables are the variables that scripts can set and that have no file
// to live in: a collection's, and the global ones. They last until the app
// closes.
type sessionVariables struct {
	mu          sync.Mutex
	globals     map[string]string
	collections map[string]map[string]string
}

// ofCollection is the map of a collection's variables, made if need be. The
// caller holds the lock.
func (v *sessionVariables) ofCollection(collection string) map[string]string {
	if v.collections == nil {
		v.collections = map[string]map[string]string{}
	}
	if v.collections[collection] == nil {
		v.collections[collection] = map[string]string{}
	}
	return v.collections[collection]
}

// Scopes are the variables that the scripts of a request in a collection see.
// It is for the run service, not the frontend.
//
//wails:ignore
func (s *RequestService) Scopes(collection string, env environment.Environment) script.Scopes {
	s.session.mu.Lock()
	defer s.session.mu.Unlock()
	return script.Scopes{
		Local:       map[string]string{},
		Environment: env.Values(),
		Collection:  maps.Clone(s.session.ofCollection(collection)),
		Globals:     maps.Clone(s.session.globals),
	}
}

// Merged is every scope in one, the most specific winning.
func Merged(scopes script.Scopes) map[string]string {
	all := map[string]string{}
	for _, values := range []map[string]string{scopes.Globals, scopes.Collection, scopes.Environment, scopes.Local} {
		maps.Copy(all, values)
	}
	return all
}

// keep puts what a script changed where it belongs: the environment's variables
// in its file, and the others in memory. A problem is added to the result's
// error, as the script itself ran.
func (s *RequestService) keep(collection string, env environment.Environment, result *script.Result) {
	s.session.mu.Lock()
	environmental := false
	for _, change := range result.Changes {
		var values map[string]string
		switch change.Scope {
		case script.ScopeCollection:
			values = s.session.ofCollection(collection)
		case script.ScopeGlobals:
			if s.session.globals == nil {
				s.session.globals = map[string]string{}
			}
			values = s.session.globals
		default:
			environmental = true
			continue
		}
		if change.Removed {
			delete(values, change.Name)
		} else {
			values[change.Name] = result.Value(change)
		}
	}
	s.session.mu.Unlock()
	if !environmental {
		return
	}
	if err := s.keepEnvironment(env.ID, result); err != nil {
		result.Error = strings.TrimSpace(result.Error + "\nThe variables could not be saved: " + err.Error())
	}
}

// keepEnvironment writes the changes into the environment as it is on disk now,
// so that an edit made meanwhile is not lost.
func (s *RequestService) keepEnvironment(id string, result *script.Result) error {
	return s.environments.Change(id, func(fresh *environment.Environment) {
		applyChanges(fresh, result)
	})
}

// applyChanges puts what a script changed in the environment into fresh.
func applyChanges(fresh *environment.Environment, result *script.Result) {
	for _, change := range result.Changes {
		if change.Scope != script.ScopeEnvironment {
			continue
		}
		named := func(v environment.Variable) bool { return strings.TrimSpace(v.Key) == change.Name }
		if change.Removed {
			fresh.Variables = slices.DeleteFunc(fresh.Variables, named)
			continue
		}
		value := result.Value(change)
		// the last of a name is the one in use
		if i := lastIndex(fresh.Variables, named); i >= 0 {
			fresh.Variables[i].Value, fresh.Variables[i].Off = value, false
		} else {
			fresh.Variables = append(fresh.Variables, environment.Variable{Key: change.Name, Value: value})
		}
	}
}

func lastIndex(variables []environment.Variable, match func(environment.Variable) bool) int {
	for i := len(variables) - 1; i >= 0; i-- {
		if match(variables[i]) {
			return i
		}
	}
	return -1
}

// scriptRequest is what a script is told of a request.
func scriptRequest(r engine.Request) script.Request {
	return script.Request{Method: r.Method, URL: r.URL, Headers: r.Headers, Body: r.Body}
}

// ScriptVariable is a variable that a script set.
type ScriptVariable struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

// ScriptVariables are those that scripts have set and that no file holds: a
// collection's, and the global ones.
type ScriptVariables struct {
	Collection []ScriptVariable `json:"collection"`
	Globals    []ScriptVariable `json:"globals"`
}

func sorted(values map[string]string) []ScriptVariable {
	list := make([]ScriptVariable, 0, len(values))
	for _, name := range slices.Sorted(maps.Keys(values)) {
		list = append(list, ScriptVariable{name, values[name]})
	}
	return list
}

// ScriptVariables lists what scripts have set in memory, for a collection and
// for all of them.
func (s *RequestService) ScriptVariables(collection string) ScriptVariables {
	s.session.mu.Lock()
	defer s.session.mu.Unlock()
	return ScriptVariables{Collection: sorted(s.session.ofCollection(collection)), Globals: sorted(s.session.globals)}
}

// SetScriptVariables replaces a collection's variables, or the global ones, with
// an edited list. A row with no name is left out, and of two with the same name
// the last stands.
func (s *RequestService) SetScriptVariables(scope script.Scope, collection string, variables []ScriptVariable) error {
	values := map[string]string{}
	for _, v := range variables {
		name := strings.TrimSpace(v.Name)
		if name == "" {
			continue
		}
		if len(v.Value) > script.MaxValue {
			return fmt.Errorf("the value of %s is longer than %d bytes", name, script.MaxValue)
		}
		values[name] = v.Value
	}
	if len(values) > script.MaxVariables {
		return fmt.Errorf("there can be no more than %d variables", script.MaxVariables)
	}
	s.session.mu.Lock()
	defer s.session.mu.Unlock()
	switch scope {
	case script.ScopeCollection:
		if s.session.collections == nil {
			s.session.collections = map[string]map[string]string{}
		}
		s.session.collections[collection] = values
	case script.ScopeGlobals:
		s.session.globals = values
	default:
		return errors.New("only collection and global variables are kept in memory")
	}
	return nil
}

// ClearScriptVariables forgets a collection's variables, or the global ones.
func (s *RequestService) ClearScriptVariables(scope script.Scope, collection string) error {
	s.session.mu.Lock()
	defer s.session.mu.Unlock()
	switch scope {
	case script.ScopeCollection:
		delete(s.session.collections, collection)
	case script.ScopeGlobals:
		s.session.globals = nil
	default:
		return errors.New("only collection and global variables are kept in memory")
	}
	return nil
}
