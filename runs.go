package main

import (
	"context"
	"errors"
	"sync"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/engine"
	"wayfare/internal/runner"
)

// RunStepEvent is pushed as each request of a run starts and ends.
const RunStepEvent = "run:step"

func init() {
	application.RegisterEvent[RunStep](RunStepEvent)
}

// RunStep is a step of a run, told to the frontend.
type RunStep struct {
	Run  int         `json:"run"` // the ID the frontend gave the run
	Step runner.Step `json:"step"`
	// URL is the address as it goes out, its variables filled with the values
	// the run has when the request starts. Set only while it is sending.
	URL string `json:"url"`
}

// RunOptions are the choices of a run that are not the plan itself.
type RunOptions struct {
	Collection  string `json:"collection"`
	Environment string `json:"environment"` // its ID, empty for none
	// KeepVariables says that what scripts change is saved as a lone send
	// saves it. Either way, later requests of the run see it.
	KeepVariables bool `json:"keepVariables"`
	// KeepResponses says that each step brings its response's body and headers;
	// otherwise only status, time and size.
	KeepResponses bool `json:"keepResponses"`
}

// RunService sends the requests of a folder or a collection one after another.
type RunService struct {
	requests *RequestService
	mu       sync.Mutex
	runs     map[int]*runner.Runner // those going on, by the frontend's ID
	// emit tells the frontend of a step; the app's events unless a test sets it
	emit func(RunStep)
}

func (s *RunService) push(step RunStep) {
	if s.emit != nil {
		s.emit(step)
		return
	}
	application.Get().Event.Emit(RunStepEvent, step)
}

// Start runs a plan, pushing each step as a RunStepEvent, and returns how the
// run went once it has ended. Cancelling the call in the frontend stops it.
// id is the frontend's name for the run, for Pause and Resume.
func (s *RunService) Start(ctx context.Context, id int, plan runner.Plan, options RunOptions) (runner.Summary, error) {
	if err := plan.Check(); err != nil {
		return runner.Summary{}, err
	}
	env, err := s.requests.environments.Get(options.Environment)
	if err != nil {
		return runner.Summary{}, err
	}
	r := new(runner.Runner)
	s.mu.Lock()
	if s.runs == nil {
		s.runs = map[int]*runner.Runner{}
	}
	if s.runs[id] != nil {
		s.mu.Unlock()
		return runner.Summary{}, errors.New("this run is already going")
	}
	s.runs[id] = r
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		delete(s.runs, id)
		s.mu.Unlock()
	}()

	// the variables of the whole run, handed from one request to the next
	scopes := s.requests.scopes(options.Collection, env)
	send := func(ctx context.Context, item runner.Item) (runner.Outcome, error) {
		sent, err := s.requests.send(ctx, options.Collection, env, item.Request, Scripts{Pre: item.Pre, Tests: item.Tests}, &scopes, options.KeepVariables)
		if !options.KeepResponses {
			sent.Response.Body, sent.Response.Headers, sent.Response.Cookies = "", nil, nil
		}
		return runner.Outcome(sent), err
	}
	report := func(step runner.Step) {
		pushed := RunStep{Run: id, Step: step}
		if step.State == runner.Sending {
			pushed.URL = engine.FillText(plan.Items[step.Index].Request.URL, merged(scopes))
		}
		s.push(pushed)
	}
	return r.Run(ctx, plan, send, report), nil
}

// running is the runner of a run going on, or nil.
func (s *RunService) running(id int) *runner.Runner {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.runs[id]
}

// Pause holds a run after the request in flight.
func (s *RunService) Pause(id int) {
	if r := s.running(id); r != nil {
		r.Pause()
	}
}

// Resume lets a paused run go on.
func (s *RunService) Resume(id int) {
	if r := s.running(id); r != nil {
		r.Resume()
	}
}
