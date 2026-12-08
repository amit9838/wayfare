package main

import (
	"embed"
	"log"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/environment"
	"wayfare/internal/history"
	"wayfare/internal/storage"
)

// The built frontend is embedded into the binary.
//
//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// The compact toolbar keeps the window buttons roughly centred in the 44px top bar.
	titleBar := application.MacTitleBarHiddenInset
	titleBar.ToolbarStyle = application.MacToolbarStyleUnifiedCompact

	configDir, err := os.UserConfigDir()
	if err != nil {
		log.Fatal(err)
	}
	settings := &SettingsService{path: filepath.Join(configDir, "wayfare", "settings.json")}
	cookies := &cookieJars{}
	sent := &HistoryService{store: history.Store{Dir: filepath.Join(configDir, "wayfare", "history")}}
	collections := &CollectionService{store: storage.Store{Dir: filepath.Join(configDir, "wayfare", "collections")}, cookies: cookies, history: sent}

	// beside the collections, not inside them, which people put in Git
	environments := environment.Store{Dir: filepath.Join(configDir, "wayfare", "environments")}

	app := application.New(application.Options{
		Name:        "Wayfare",
		Description: "Desktop API client",
		Services: []application.Service{
			application.NewService(settings),
			application.NewService(&RequestService{cookies: cookies, environments: environments}),
			application.NewService(&EnvironmentService{store: environments}),
			application.NewService(collections),
			application.NewService(sent),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     "Wayfare",
		Width:     1280,
		Height:    800,
		MinWidth:  960,
		MinHeight: 600,
		Mac: application.MacWindow{
			InvisibleTitleBarHeight: 44,
			TitleBar:                titleBar,
		},
		BackgroundColour: application.NewRGB(19, 18, 17),
		URL:              "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
