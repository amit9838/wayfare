import {createMemo, createSignal, For, Show} from "solid-js";
import type {Saved} from "../../bindings/wayfare/internal/storage";
import {collectionNames, currentCollection, library, libraryError} from "../collections";
import {Button, Dropdown, expand, MethodTag, panelId, StatusDot, Tabs, type Method} from "../design-system";
import {openDialog, openEnvironments} from "../dialogs";
import {activeEnvironment, ENVIRONMENTS_ICON} from "../environments";
import {shortcut} from "../lib/platform";
import {toTree} from "../lib/tree";
import {Menu, openLibraryMenu, openMenuFrom} from "../menus";
import {Phase, runners} from "../runner";
import {active, askMove, openSaved, switchCollection} from "../store";
import {HistoryList} from "./HistoryList";

const row = 'focus-ring flex w-full items-center gap-2 text-left hover:bg-selected/60';
const treeRow = [row, 'min-h-[26px] rounded-sm px-2'];
// the full width of the sidebar, with its icon in line with the rows above
const toolRow = [row, 'min-h-8 px-4 type-small'];

// A tool can end its row with a live dot, and says what it stands for
const tools: {name: string; icon: string; open: () => void; live?: () => string | undefined}[] = [
    {name: 'Environments', icon: ENVIRONMENTS_ICON, open: openEnvironments, live: () => {
        const used = activeEnvironment();
        return used && `${used.name} is in use`;
    }},
];

function SavedRow(props: {saved: Saved; nested?: boolean}) {
    return (
        <button
            type="button"
            class={[treeRow, {'pl-7': props.nested}, 'aria-[current=true]:bg-selected aria-[current=true]:hover:bg-selected']}
            data-menu={Menu.Request}
            data-target={props.saved.path}
            aria-current={active().path === props.saved.path ? 'true' : 'false'}
            aria-keyshortcuts="F2 M Delete"
            onClick={() => openSaved(props.saved)}
            onKeyDown={(e) => {
                const question = {path: props.saved.path, name: props.saved.request.name};
                // a Mac's delete key is Backspace
                if (e.key === 'F2') openDialog({kind: 'rename', ...question});
                else if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) askMove(question.path);
                else if (e.key === 'Delete' || e.key === 'Backspace') openDialog({kind: 'delete', ...question});
                else return;
                e.preventDefault();
            }}
        >
            <MethodTag method={props.saved.request.method as Method} class="w-[38px] flex-none"/>
            <span class="min-w-0 truncate">{props.saved.request.name}</span>
        </button>
    );
}

/** How the run of a folder is going, while its runner tab is open: running, or how many failed. */
function FolderRun(props: {collection: string; folder: string}) {
    const runner = () => runners.open.find((r) => r.collection === props.collection && r.folder === props.folder);
    const failed = () => (runner()?.phase === Phase.Done ? runner()?.summary?.failed ?? 0 : 0);
    return (
        <>
            <Show when={runner()?.phase === Phase.Running}>
                <StatusDot tone="info" label="Running"/>
            </Show>
            <Show when={failed()}>
                <span class="type-code-sm text-danger">{failed()} failed</span>
            </Show>
        </>
    );
}

const TABS = 'sidebar';

/** Books on a shelf: the sidebar's collections, and wherever else a collection is meant. */
export const COLLECTIONS_ICON = 'M4 5v15M8 8v12M12 5v15M15 6l4.5 14M3 20h18';

/** What the sidebar lists for its collection. */
enum View {
    Collections = 'Collections',
    History = 'History',
}

// books on a shelf, and a clock wound back
const views = [
    {id: View.Collections, label: View.Collections, icon: COLLECTIONS_ICON},
    {id: View.History, label: View.History, icon: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2'},
];

export function Sidebar(props: {query: string}) {
    const [view, setView] = createSignal(View.Collections);
    const query = () => props.query.trim().toLowerCase();
    const tree = createMemo(() => toTree(library(), currentCollection(), query()));
    const empty = () => !tree().folders.length && !tree().loose.length;

    return (
        <aside class="flex min-h-0 flex-col border-r border-border bg-surface">
            <Tabs
                name={TABS}
                label="Sidebar view"
                boxed
                value={view()}
                tabs={views}
                onChange={setView}
            />
            <div id={panelId(TABS, view())} role="tabpanel" aria-label={view()} class="min-h-0 flex-1 overflow-auto px-2 pt-1 pb-3">
                <div class="flex items-center gap-1 pb-2">
                    <Dropdown
                        label="Collection"
                        size="sm"
                        ghost
                        class="min-w-0 flex-1"
                        buttonClass="type-body-strong"
                        value={currentCollection()}
                        options={collectionNames().map((value) => ({value}))}
                        onChange={switchCollection}
                    />
                    <Button
                        variant="ghost"
                        size="icon"
                        class="flex-none"
                        aria-label="Collection actions"
                        aria-haspopup="menu"
                        title="Collection actions"
                        onClick={(e) => openLibraryMenu(e.currentTarget)}
                    >
                        <svg class="size-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <circle cx="5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="19" cy="12" r="1.75"/>
                        </svg>
                    </Button>
                </div>
                <Show when={view() === View.Collections} fallback={<HistoryList query={props.query}/>}>
                    {/* keyed by name and path, so that a new listing keeps folders closed and the focus in place */}
                    <For each={tree().folders} keyed={(folder) => folder.name}>
                        {(folder) => (
                            <details open>
                                <summary
                                    class={[treeRow, 'group list-none gap-1! text-muted [&::-webkit-details-marker]:hidden']}
                                    data-menu={Menu.Folder}
                                    data-target={folder().path}
                                    aria-keyshortcuts="F2 Delete"
                                    onClick={(e) => {
                                        // not open yet: the click opens it after this
                                        const details = e.currentTarget.parentElement as HTMLDetailsElement;
                                        if (!details.open) requestAnimationFrame(() => expand(details.lastElementChild!));
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'F2') openDialog({kind: 'renameFolder', path: folder().path, name: folder().name});
                                        else if (e.key === 'Delete' || e.key === 'Backspace') openDialog({kind: 'deleteFolder', path: folder().path, name: folder().name});
                                        else return;
                                        e.preventDefault();
                                    }}
                                >
                                    {/* the arrow reacts to this folder's own details element */}
                                    <svg class="size-4 flex-none motion-safe:transition-transform [details[open]>summary>&]:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                        <path d="m9 6 6 6-6 6"/>
                                    </svg>
                                    <svg class="size-4 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                        <path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/>
                                    </svg>
                                    <span class="min-w-0 truncate">{folder().name}</span>
                                    <span class="ml-auto flex flex-none items-center gap-1">
                                        <FolderRun collection={currentCollection()} folder={folder().name}/>
                                        <button
                                            type="button"
                                            // under the pointer, or with the focus on the row or on it
                                            class="focus-ring flex size-5 items-center justify-center rounded-sm text-faint opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 hover:bg-selected hover:text-foreground focus-visible:opacity-100"
                                            aria-label={`${folder().name} actions`}
                                            aria-haspopup="menu"
                                            title="Folder actions"
                                            onClick={(e) => {
                                                // the summary would fold the folder
                                                e.preventDefault();
                                                e.stopPropagation();
                                                openMenuFrom(e.currentTarget);
                                            }}
                                            onKeyDown={(e) => e.stopPropagation()}
                                        >
                                            <svg class="size-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                                <circle cx="5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="19" cy="12" r="1.75"/>
                                            </svg>
                                        </button>
                                    </span>
                                </summary>
                                <div>
                                    <For each={folder().requests} keyed={(saved) => saved.path}>
                                        {(saved) => <SavedRow saved={saved()} nested/>}
                                    </For>
                                </div>
                            </details>
                        )}
                    </For>
                    <For each={tree().loose} keyed={(saved) => saved.path}>
                        {(saved) => <SavedRow saved={saved()}/>}
                    </For>
                    <Show when={empty()}>
                        <p class="px-2 text-muted">{query() ? 'No matching requests' : `No saved requests yet. Press ${shortcut('S')} to save one.`}</p>
                    </Show>
                    <Show when={libraryError()}>
                        <p class="px-2 pt-2 type-small break-words text-danger select-text" role="alert">{libraryError()}</p>
                    </Show>
                    <For each={library().problems ?? []}>
                        {(problem) => <p class="px-2 pt-2 type-small break-words text-warning select-text">Could not read {problem}</p>}
                    </For>
                </Show>
            </div>
            {/* stays in view however long the list above it grows */}
            <nav class="flex-none divide-y divide-border border-t border-border text-muted" aria-label="Tools">
                <For each={tools}>
                    {(tool) => (
                        <button type="button" class={toolRow} onClick={tool.open}>
                            <svg class="size-3.5 flex-none opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d={tool.icon}/>
                            </svg>
                            <span class="min-w-0 flex-1 truncate">{tool.name}</span>
                            {tool.live?.() ? (
                                <StatusDot tone="success" dim label={tool.live()}/>
                            ) : null}
                        </button>
                    )}
                </For>
            </nav>
        </aside>
    );
}
