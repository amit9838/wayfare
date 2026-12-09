package main

import (
	"wayfare/internal/engine"
	"wayfare/internal/script"
)

// RunTests runs a request's test script against the response it brought. The
// script cannot change anything, so a failing one never undoes the send.
func (s *RequestService) RunTests(source string, response engine.Response) script.Result {
	return script.Run(source, response)
}
