package main

import (
	"context"
	"testing"

	"wayfare/internal/engine"
	"wayfare/internal/runner"
	"wayfare/internal/runs"
)

func TestRunsAPlanAndPushesItsSteps(t *testing.T) {
	requests, env, server, asked := scripted(t)
	var pushed []RunStep
	s := &RunService{requests: requests, store: runs.Store{Dir: t.TempDir()}, emit: func(step RunStep) { pushed = append(pushed, step) }}
	plan := runner.Plan{Iterations: 1, Items: []runner.Item{
		{Name: "login", Request: engine.Request{URL: "{{base}}/login"}, Tests: `
			wa.test('has a token', () => pm.expect(pm.response.json().token).to.be.a('string'));
			pm.environment.set('token', pm.response.json().token);`},
		{Name: "me", Request: engine.Request{URL: "{{base}}/me?t={{token}}"}, Tests: `wa.test('fails', () => pm.expect(1).to.equal(2));`},
	}}

	finished, err := s.Start(context.Background(), 7, "", plan, RunOptions{Collection: "c", Environment: env.ID})
	if err != nil {
		t.Fatal(err)
	}
	summary := finished.Summary
	if finished.Number != 1 || finished.Problem != "" {
		t.Errorf("finished %+v", finished)
	}
	if kept, err := s.Runs("c"); err != nil || len(kept) != 1 || kept[0].Steps[1].Name != "me" || kept[0].Environment != "Local" || len(kept[0].Steps[1].Tests) != 1 {
		t.Errorf("kept %+v, %v", kept, err)
	}
	if err := s.ClearRuns("c"); err != nil {
		t.Fatal(err)
	}
	if kept, err := s.Runs("c"); err != nil || len(kept) != 0 {
		t.Errorf("after clearing: %d runs, %v", len(kept), err)
	}
	if summary.Passed != 1 || summary.Failed != 1 || summary.TestsPassed != 1 || summary.TestsFailed != 1 {
		t.Errorf("summary %+v", summary)
	}
	if len(*asked) != 2 || (*asked)[1] != "/me?t=from-server" {
		t.Errorf("asked %q", *asked)
	}
	if len(pushed) != 4 {
		t.Fatalf("pushed %+v", pushed)
	}
	if sending := pushed[2]; sending.Run != 7 || sending.Step.State != runner.Sending || sending.URL != server.URL+"/me?t=from-server" {
		t.Errorf("sending %+v", sending)
	}
	// responses not kept: status and size, but no body
	if done := pushed[1].Step.Outcome; done == nil || done.Response.Status != 200 || done.Response.Body != "" || done.Response.Size == 0 {
		t.Errorf("first outcome %+v", done)
	}
	// variables not kept
	if got, _ := requests.environments.load(env.ID); got.Values()["token"] != "" {
		t.Errorf("environment = %+v", got.Variables)
	}
}

func TestARunIsCheckedBeforeItStarts(t *testing.T) {
	s := &RunService{requests: &RequestService{environments: &EnvironmentService{}}, emit: func(RunStep) { t.Error("pushed a step") }}
	if _, err := s.Start(context.Background(), 1, "", runner.Plan{Iterations: 1}, RunOptions{}); err == nil {
		t.Error("ran an empty plan")
	}
}
