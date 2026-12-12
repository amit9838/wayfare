package engine

import (
	"net/http/httptrace"
	"slices"
	"testing"
	"time"
)

// The hooks are called by hand, as a real server cannot be made to reply early
// every time.
func TestTimesWaitingWhenTheReplyComesEarly(t *testing.T) {
	recorder := newRecorder()
	hooks := recorder.hooks()

	hooks.WroteHeaders()
	hooks.GotFirstResponseByte() // the body is still being sent
	hooks.WroteRequest(httptrace.WroteRequestInfo{})
	timing, _, _ := recorder.finish()

	want := []Phase{PhaseWaiting, PhaseDownload}
	if got := phases(timing); !slices.Equal(got, want) {
		t.Errorf("phases %v, want %v", got, want)
	}
}

func TestWaitingLeavesOutTheUpload(t *testing.T) {
	recorder := newRecorder()
	hooks := recorder.hooks()

	hooks.WroteHeaders()
	time.Sleep(20 * time.Millisecond) // sending the body
	hooks.WroteRequest(httptrace.WroteRequestInfo{})
	hooks.GotFirstResponseByte()
	timing, _, _ := recorder.finish()

	if len(timing) == 0 || timing[0].Phase != PhaseWaiting || timing[0].Start < 20 {
		t.Errorf("waiting should start after the body was sent: %+v", timing)
	}
}
