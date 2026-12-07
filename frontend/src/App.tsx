import {createSignal} from "solid-js";
import {RequestPane} from "./components/RequestPane";
import {RequestTabs} from "./components/RequestTabs";
import {ResponsePane} from "./components/ResponsePane";
import {Sidebar} from "./components/Sidebar";
import {StatusBar} from "./components/StatusBar";
import {TopBar} from "./components/TopBar";
import {UrlBar} from "./components/UrlBar";

export function App() {
    const [query, setQuery] = createSignal('');

    return (
        <>
            <TopBar query={query()} onQuery={setQuery}/>
            <div class="grid min-h-0 flex-1 grid-cols-[257px_minmax(0,1fr)]">
                <Sidebar query={query()}/>
                <main class="flex min-h-0 min-w-0 flex-col">
                    <RequestTabs/>
                    <UrlBar/>
                    <div class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.07fr)]">
                        <RequestPane/>
                        <ResponsePane/>
                    </div>
                </main>
            </div>
            <StatusBar/>
        </>
    );
}
