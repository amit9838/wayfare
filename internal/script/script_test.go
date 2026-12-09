package script

import (
	"strings"
	"testing"
	"time"

	"wayfare/internal/engine"
)

func reply() engine.Response {
	return engine.Response{
		Status:   200,
		Line:     "200 OK",
		Headers:  []engine.Header{{Key: "Content-Type", Value: "application/json"}, {Key: "X-Tag", Value: "a"}, {Key: "x-tag", Value: "b"}},
		Body:     `{"name":"Ada","tags":["x","y"],"n":{"deep":1}}`,
		Duration: 120,
		Size:     48,
	}
}

func TestPassAndFail(t *testing.T) {
	r := Run(`
		test('status is 200', () => expect(response.status).toBe(200));
		test('status is 404', () => expect(response.status).toBe(404));
	`, reply())
	if r.Error != "" {
		t.Fatalf("Error = %q", r.Error)
	}
	if len(r.Tests) != 2 || !r.Tests[0].Passed || r.Tests[1].Passed {
		t.Fatalf("Tests = %+v", r.Tests)
	}
	if r.Tests[1].Error != "Expected 200 to be 404" {
		t.Errorf("Error = %q", r.Tests[1].Error)
	}
}

func TestResponseValues(t *testing.T) {
	r := Run(`
		test('parts', () => {
			expect(response.statusText).toBe('OK');
			expect(response.headers.get('CONTENT-type')).toBe('application/json');
			expect(response.headers.get('x-tag')).toBe('a, b');
			expect(response.headers.get('missing')).toBe(undefined);
			expect(response.time).toBe(120);
			expect(response.size).toBe(48);
			const body = response.json();
			expect(body.name).toBe('Ada');
			expect(body).toHaveProperty('n.deep');
			expect(body.tags).toEqual(['x', 'y']);
			expect(body.tags).toContain('y');
			expect(response.body).toMatch('^\\{');
			expect(response.time).toBeGreaterThan(100);
			expect(response.time).toBeLessThan(200);
			expect(body.name).not.toBe('Bob');
		});
	`, reply())
	if r.Error != "" || len(r.Tests) != 1 || !r.Tests[0].Passed {
		t.Fatalf("%+v", r)
	}
}

func TestNotFailsWhenItHolds(t *testing.T) {
	r := Run(`test('x', () => expect(1).not.toBe(1));`, reply())
	if r.Tests[0].Passed || r.Tests[0].Error != "Expected 1 not to be 1" {
		t.Errorf("%+v", r.Tests[0])
	}
}

func TestThrowInTest(t *testing.T) {
	r := Run(`test('boom', () => { throw new Error('boom'); });
	          test('after', () => {});`, reply())
	if len(r.Tests) != 2 || r.Tests[0].Error != "boom" || !r.Tests[1].Passed {
		t.Errorf("%+v", r.Tests)
	}
}

func TestBadJSONFailsOnlyThatTest(t *testing.T) {
	resp := reply()
	resp.Body = "<html>"
	r := Run(`test('json', () => response.json());`, resp)
	if r.Error != "" || r.Tests[0].Passed || r.Tests[0].Error == "" {
		t.Errorf("%+v", r)
	}
}

func TestSyntaxError(t *testing.T) {
	r := Run(`test('x', () => {`, reply())
	if r.Error == "" || len(r.Tests) != 0 {
		t.Errorf("%+v", r)
	}
}

func TestThrowOutsideTestKeepsEarlierTests(t *testing.T) {
	r := Run(`test('first', () => {}); throw new Error('late');`, reply())
	if r.Error != "late" || len(r.Tests) != 1 {
		t.Errorf("%+v", r)
	}
}

func TestTestNeedsAFunction(t *testing.T) {
	r := Run(`test('x', 1);`, reply())
	if !strings.Contains(r.Error, "needs a function") {
		t.Errorf("Error = %q", r.Error)
	}
}

func TestConsole(t *testing.T) {
	r := Run(`console.log('a', 1, {b: 2}, [3]);`, reply())
	if len(r.Logs) != 1 || r.Logs[0] != `a 1 {"b":2} [3]` {
		t.Errorf("Logs = %q", r.Logs)
	}
}

func TestLogsAreCapped(t *testing.T) {
	r := Run(`for (let i = 0; i < 5000; i++) console.log(i);`, reply())
	if len(r.Logs) != MaxLogs {
		t.Errorf("%d logs", len(r.Logs))
	}
}

func TestNothingToReachOutside(t *testing.T) {
	r := Run(`test('x', () => {
		expect(typeof fetch).toBe('undefined');
		expect(typeof require).toBe('undefined');
		expect(typeof XMLHttpRequest).toBe('undefined');
	});`, reply())
	if !r.Tests[0].Passed {
		t.Errorf("%+v", r.Tests[0])
	}
}

func TestEndlessLoopIsStopped(t *testing.T) {
	// the test ends the run, and the tests of a script after it are not run
	r := run(`test('loops', () => { while (true) {} }); test('never', () => {});`, reply(), 100*time.Millisecond)
	if !strings.Contains(r.Error, "was stopped") || len(r.Tests) != 0 {
		t.Errorf("%+v", r)
	}
}
