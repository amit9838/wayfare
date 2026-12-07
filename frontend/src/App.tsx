import {createSignal, onSettled} from "solid-js";
import {ContextMenu, Splitter} from "./design-system";
import {RequestPane} from "./components/RequestPane";
import {RequestTabs} from "./components/RequestTabs";
import {ResponsePane} from "./components/ResponsePane";
import {SettingsDialog} from "./components/SettingsDialog";
import {Sidebar} from "./components/Sidebar";
import {StatusBar} from "./components/StatusBar";
import {TopBar} from "./components/TopBar";
import {UrlBar} from "./components/UrlBar";

const SIDEBAR = 257;
const REQUEST_SHARE = 1 / 2.07; // of the work area; the response gets the rest

export function App() {
    const [query, setQuery] = createSignal('');
    // Not saved yet: pane sizes reset when the app restarts.
    const [sidebar, setSidebar] = createSignal(SIDEBAR);
    const [share, setShare] = createSignal(REQUEST_SHARE);
    let panes!: HTMLDivElement;
    const [settingsOpen, setSettingsOpen] = createSignal(false);

    onSettled(() => {
        const openSettings = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === ',') {
                e.preventDefault();
                setSettingsOpen(true);
            }
        };
        document.addEventListener('keydown', openSettings);
        return () => document.removeEventListener('keydown', openSettings);
    });

    return (
        <>
            <TopBar query={query()} onQuery={setQuery} onSettings={() => setSettingsOpen(true)}/>
            <div
                class="grid min-h-0 flex-1"
                // The upper limit keeps the work area usable when the window shrinks.
                style={{'grid-template-columns': `clamp(180px, ${sidebar()}px, 100vw - 600px) 0 minmax(0, 1fr)`}}
            >
                <Sidebar query={query()}/>
                <Splitter label="Resize sidebar" min={180} max={480} reserve={600} onResize={setSidebar} onReset={() => setSidebar(SIDEBAR)}/>
                <main class="flex min-h-0 min-w-0 flex-col">
                    <RequestTabs/>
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
                </main>
            </div>
            <StatusBar/>
            <SettingsDialog open={settingsOpen()} onClose={() => setSettingsOpen(false)}/>
            <ContextMenu/>
        </>
    );
}
