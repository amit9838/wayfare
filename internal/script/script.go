// Package script runs the test script of a request against its response. It
// knows nothing about the app. The script is JavaScript, run by goja, which
// gives it no network, no files and no clock beyond Date: it can only read the
// response it is handed.
package script

import (
	_ "embed"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/dop251/goja"

	"wayfare/internal/engine"
)

const (
	// TimeLimit is how long a script may run.
	TimeLimit = 5 * time.Second
	// MaxLogs is the most console lines that are kept.
	MaxLogs = 1000
)

//go:embed prelude.js
var prelude string

// Test is the outcome of one test() call.
type Test struct {
	Name   string `json:"name"`
	Passed bool   `json:"passed"`
	Error  string `json:"error"` // why it failed, empty if it passed
}

// Result is what a run found. Error is set when the script itself could not
// run to its end: a syntax error, a throw outside a test, or the time limit.
// The tests that finished before then are still in Tests.
type Result struct {
	Tests []Test   `json:"tests"`
	Logs  []string `json:"logs"`
	Error string   `json:"error"`
}

// Run runs source against a response. It never fails: a script that goes wrong
// is reported in the Result.
func Run(source string, r engine.Response) Result {
	return run(source, r, TimeLimit)
}

func run(source string, r engine.Response, limit time.Duration) Result {
	result := Result{Tests: []Test{}, Logs: []string{}}
	vm := goja.New()

	vm.Set("__response", responseValues(r))
	vm.Set("__log", func(line string) {
		if len(result.Logs) < MaxLogs {
			result.Logs = append(result.Logs, line)
		}
	})
	vm.Set("test", func(call goja.FunctionCall) goja.Value {
		name := call.Argument(0).String()
		fn, ok := goja.AssertFunction(call.Argument(1))
		if !ok {
			panic(vm.NewTypeError("test(name, fn) needs a function"))
		}
		_, err := fn(goja.Undefined())
		var stopped *goja.InterruptedError
		if errors.As(err, &stopped) {
			return goja.Undefined() // the run reports it
		}
		t := Test{Name: name, Passed: err == nil}
		if err != nil {
			t.Error = message(err)
		}
		result.Tests = append(result.Tests, t)
		return goja.Undefined()
	})

	// The interrupt stays set once raised, so a script cannot carry on after it.
	timer := time.AfterFunc(limit, func() { vm.Interrupt("time limit") })
	defer timer.Stop()

	if _, err := vm.RunString(prelude); err != nil {
		result.Error = "The script could not start: " + message(err)
		return result
	}
	if _, err := vm.RunString(source); err != nil {
		var stopped *goja.InterruptedError
		if errors.As(err, &stopped) {
			result.Error = fmt.Sprintf("The script ran for more than %s and was stopped.", limit)
		} else {
			result.Error = message(err)
		}
	}
	return result
}

// responseValues is the response as plain values for the script.
func responseValues(r engine.Response) map[string]any {
	headers := map[string]any{}
	for _, h := range r.Headers {
		name := strings.ToLower(h.Key)
		if old, ok := headers[name]; ok {
			headers[name] = old.(string) + ", " + h.Value
		} else {
			headers[name] = h.Value
		}
	}
	return map[string]any{
		"status":     r.Status,
		"statusText": strings.TrimSpace(strings.TrimPrefix(r.Line, fmt.Sprint(r.Status))),
		"headers":    headers,
		"body":       r.Body,
		"time":       r.Duration,
		"size":       r.Size,
	}
}

// message is the text of an error: for a throw, what was thrown.
func message(err error) string {
	var thrown *goja.Exception
	if !errors.As(err, &thrown) {
		return err.Error()
	}
	if o, ok := thrown.Value().(*goja.Object); ok {
		if m := o.Get("message"); m != nil && !goja.IsUndefined(m) {
			return m.String()
		}
	}
	return thrown.Value().String()
}
