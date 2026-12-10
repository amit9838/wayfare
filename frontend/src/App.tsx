import {createSignal, onSettled, Show} from "solid-js";
import {ContextMenu, Splitter} from "./design-system";
import {searchText} from "./commands";
import {RequestBreadcrumb} from "./components/request/RequestBreadcrumb";
import {EnvironmentDialog} from "./components/environments/EnvironmentDialog";
import {RequestDialog} from "./components/dialogs/RequestDialog";
import {RequestPane} from "./components/request/RequestPane";
import {RequestTabs} from "./components/request/RequestTabs";
import {RunnerView} from "./components/runner/RunnerView";
import {ResponsePane} from "./components/response/ResponsePane";
import {SettingsDialog} from "./components/settings/SettingsDialog";
import {Sidebar} from "./components/sidebar/Sidebar";
import {StatusBar} from "./components/shell/StatusBar";
import {TopBar} from "./components/shell/TopBar";
import {UrlBar} from "./components/request/UrlBar";
import {closeEnvironments, closeSettings, environmentsOpen, openSettings, settingsDialog} from "./dialogs";
import {isMac} from "./lib/platform";
import {closeRunner, failedPaths, Phase, shownRunner, startRun, stopRun} from "./runner";
import {active, askClose, openNew, save, send} from "./store";

const SIDEBAR = 257;
const REQUEST_SHARE = 1 / 2.07; // of the work area; the response gets the rest

export function App() {
    const [query, setQuery] = createSignal('');
    // Not saved yet: pane sizes reset when the app restarts.
    const [sidebar, setSidebar] = createSignal(SIDEBAR);
    const [share, setShare] = createSignal(REQUEST_SHARE);
    let panes!: HTMLDivElement;

    onSettled(() => {
        const shortcuts = (e: KeyboardEvent) => {
            if (!e.metaKey && !e.ctrlKey) return;
            // a Mac keeps Ctrl with these for editing text
            const tabKey = (isMac ? e.metaKey : e.ctrlKey) && !e.shiftKey && !e.altKey ? e.key.toLowerCase() : '';
            if (tabKey === 't' || tabKey === 'w') {
                e.preventDefault();
                if (e.repeat || document.querySelector('dialog[open]')) return;
                const runner = shownRunner();
                if (tabKey === 't') openNew();
                else if (runner) closeRunner(runner.id);
                else askClose(active().id);
            } else if (e.key === ',') {
                e.preventDefault();
                openSettings();
            } else if (e.key.toLowerCase() === 's') {
                e.preventDefault();
                // not while a dialog is asking something already
                if (!document.querySelector('dialog[open]') && !shownRunner()) save();
            } else if (e.key === 'Enter' && !document.querySelector('dialog[open]')) {
                // ours alone: the body editor would add a line, and a focused button would be pressed
                e.preventDefault();
                e.stopPropagation();
                if (e.repeat) return;
                // in a runner tab: start a run, or stop the one going on
                const runner = shownRunner();
                if (!runner) send();
                else if (runner.phase === Phase.Running) stopRun(runner.id);
                // on the results, the primary button: the failed ones again, if any
                else if (runner.phase === Phase.Done && failedPaths(runner).length) void startRun(runner.id, failedPaths(runner));
                else void startRun(runner.id);
            }
        };
        // before whatever has the focus gets the key
        document.addEventListener('keydown', shortcuts, true);
        return () => document.removeEventListener('keydown', shortcuts, true);
    });

    return (
        <>
            <TopBar query={query()} onQuery={setQuery} onSettings={() => openSettings()}/>
            <div
                class="grid min-h-0 flex-1"
                // The upper limit keeps the work area usable when the window shrinks.
                style={{'grid-template-columns': `clamp(180px, min(${sidebar()}px, 480px), 100vw - 600px) 0 minmax(0, 1fr)`}}
            >
                <Sidebar query={searchText(query())}/>
                <Splitter label="Resize sidebar" min={180} max={480} reserve={600} onResize={setSidebar} onReset={() => setSidebar(SIDEBAR)}/>
                <main class="flex min-h-0 min-w-0 flex-col">
                    <RequestTabs/>
                    <Show
                        when={shownRunner()}
                        fallback={
                            <>
                                <RequestBreadcrumb/>
                                <UrlBar/>
                                <div
                                    ref={panes}
                                    class="grid min-h-0 flex-1"
                                    style={{'grid-template-columns': `minmax(280px, ${share()}fr) 0 minmax(280px, ${1 - share()}fr)`}}
                                >
                                    <RequestPane/>
                                    <Splitter label="Resize request and response" min={280} reserve={280} onResize={(width) => setShare(width / panes.clientWidth)} onReset={() => setShare(REQUEST_SHARE)}/>
                                    <ResponsePane/>
                                </div>
                            </>
                        }
                    >
                        {(runner) => <RunnerView runner={runner()}/>}
                    </Show>
                </main>
            </div>
            <StatusBar/>
            <SettingsDialog open={settingsDialog() !== null} setting={settingsDialog()?.setting} shortcuts={settingsDialog()?.shortcuts} onClose={closeSettings}/>
            <EnvironmentDialog open={environmentsOpen()} onClose={closeEnvironments}/>
            <RequestDialog/>
            <ContextMenu/>
        </>
    );
}
