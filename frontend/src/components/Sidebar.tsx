import {createMemo, For, Show} from "solid-js";
import type {Saved} from "../../bindings/wayfare/internal/storage";
import {collectionNames, currentCollection, library, libraryError} from "../collections";
import {Button, Dropdown, expand, MethodTag, type Method} from "../design-system";
import {openDialog} from "../dialogs";
import {shortcut} from "../lib/platform";
import {toTree} from "../lib/tree";
import {Menu, openLibraryMenu} from "../menus";
import {changeSettings} from "../settings";
import {active, askMove, openSaved} from "../store";

const row = 'focus-ring flex w-full items-center gap-2 px-2 text-left hover:bg-selected/60';
// the saved requests and their folders are tighter than the tools below them
const treeRow = [row, 'min-h-[26px] rounded-sm'];
const toolRow = [row, 'min-h-[30px] rounded-md'];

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

export function Sidebar(props: {query: string}) {
    const query = () => props.query.trim().toLowerCase();
    const tree = createMemo(() => toTree(library(), currentCollection(), query()));
    const empty = () => !tree().folders.length && !tree().loose.length;

    return (
        <aside class="min-h-0 overflow-auto border-r border-border bg-surface px-2 py-3">
            <div class="flex items-center gap-1 pb-2">
                <Dropdown
                    label="Collection"
                    size="sm"
                    ghost
                    class="min-w-0 flex-1"
                    buttonClass="type-body-strong"
                    icon={
                        // books on a shelf
                        <svg class="size-4 flex-none text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M4 5v15M8 8v12M12 5v15M15 6l4.5 14M3 20h18"/>
                        </svg>
                    }
                    value={currentCollection()}
                    options={collectionNames().map((value) => ({value}))}
                    onChange={(collection) => changeSettings({collection})}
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
            {/* keyed by name and path, so that a new listing keeps folders closed and the focus in place */}
            <For each={tree().folders} keyed={(folder) => folder.name}>
                {(folder) => (
                    <details open>
                        <summary
                            class={[treeRow, 'list-none gap-1! text-muted [&::-webkit-details-marker]:hidden']}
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
            <nav class="mt-3 border-t border-border pt-3 text-muted" aria-label="Tools">
                <For each={['History', 'Environments', 'Load tests', 'MCP servers']}>
                    {(name) => <button type="button" class={toolRow}>{name}</button>}
                </For>
            </nav>
        </aside>
    );
}
