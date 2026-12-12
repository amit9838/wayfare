package requests

import (
	"wayfare/internal/core/engine"
	"wayfare/internal/formats/curl"
)

// ParseCurl reads a pasted curl command.
func (s *RequestService) ParseCurl(command string) (curl.Command, error) {
	return curl.Parse(command)
}

// FormatCurl writes a request as a curl command, with an environment's
// variables filled in.
func (s *RequestService) FormatCurl(environmentID string, request engine.Request) (string, error) {
	values, err := s.values(environmentID)
	if err != nil {
		return "", err
	}
	return curl.Format(engine.Fill(request, values))
}
