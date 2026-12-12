package main

import (
	"embed"
	"log"

	"wayfare/internal/app"
)

// The built frontend is embedded into the binary. This has to be here: an embed
// cannot reach a folder above the file that holds it.
//
//go:embed all:frontend/dist
var assets embed.FS

func main() {
	if err := app.Run(assets); err != nil {
		log.Fatal(err)
	}
}
