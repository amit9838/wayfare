package main

import (
	"wayfare/internal/curl"
	"wayfare/internal/engine"
)

// ParseCurl reads a pasted curl command.
func (s *RequestService) ParseCurl(command string) (curl.Command, error) {
	return curl.Parse(command)
}

// FormatCurl writes a request as a curl command.
func (s *RequestService) FormatCurl(request engine.Request) (string, error) {
	return curl.Format(request)
}
