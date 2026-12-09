package main

import (
	"embed"
	"log"
	"os"
	"path/filepath"
	"runtime"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/environment"
	"wayfare/internal/history"
	"wayfare/internal/runs"
	"wayfare/internal/storage"
)

// The built frontend is embedded into the binary.
//
//go:embed all:frontend/dist
var assets embed.FS

func main() {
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
	requests := &RequestService{cookies: cookies, environments: environments}
	ran := &RunService{requests: requests, store: runs.Store{Dir: filepath.Join(configDir, "wayfare", "runs")}}
	collections.runs = ran

	app := application.New(application.Options{
		Name:        "Wayfare",
		Description: "Desktop API client",
		Services: []application.Service{
			application.NewService(settings),
			application.NewService(requests),
			application.NewService(ran),
			application.NewService(&EnvironmentService{store: environments}),
			application.NewService(collections),
			application.NewService(sent),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		// The desktop file is installed under this name (build/linux), which is how
		// a Linux desktop finds the window's name and icon.
		Linux: application.LinuxOptions{
			ApplicationID: "com.wayfare.app",
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	// The menu macOS would get, less its File menu: all that holds is Close, which
	// would take ⌘W from the tabs and close the window instead.
	if runtime.GOOS == "darwin" {
		menu := application.NewMenu()
		menu.AddRole(application.AppMenu)
		menu.AddRole(application.EditMenu)
		menu.AddRole(application.ViewMenu)
		menu.AddRole(application.WindowMenu)
		menu.AddRole(application.HelpMenu)
		app.Menu.SetApplicationMenu(menu)
	}

	// The compact toolbar keeps the window buttons roughly centred in the 37px top bar.
	titleBar := application.MacTitleBarHiddenInset
	titleBar.ToolbarStyle = application.MacToolbarStyleUnifiedCompact

	// Elsewhere there is no frame: the top bar is the title bar, and draws the window's
	// buttons. On Linux this is also what gives the edges that resize it.
	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     "Wayfare",
		Frameless: runtime.GOOS != "darwin",
		Width:     1280,
		Height:    800,
		MinWidth:  960,
		MinHeight: 600,
		Mac: application.MacWindow{
			InvisibleTitleBarHeight: 37,
			TitleBar:                titleBar,
		},
		BackgroundColour: application.NewRGB(19, 18, 17),
		URL:              "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
