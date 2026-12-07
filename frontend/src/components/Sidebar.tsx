import {createMemo, For, Show} from "solid-js";
import type {Saved} from "../../bindings/wayfare/internal/storage";
import {collections, collectionsError} from "../collections";
import {Button, MethodTag, type Method} from "../design-system";
import {openDialog} from "../dialogs";
import {shortcut} from "../lib/platform";
import {toTree} from "../lib/tree";
import {Menu} from "../menus";
import {active, askMove, openNew, openSaved} from "../store";

const row = 'focus-ring flex min-h-[30px] w-full items-center gap-2 rounded-md px-2 text-left hover:bg-raised';

function SavedRow(props: {saved: Saved; nested?: boolean}) {
    return (
        <button
            type="button"
            class={[row, {'pl-5': props.nested}, 'aria-[current=true]:bg-selected']}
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
    const tree = createMemo(() => toTree(collections(), query()));
    const empty = () => !tree().folders.length && !tree().loose.length;

    return (
        <aside class="min-h-0 overflow-auto border-r border-border bg-surface px-2 py-3">
            <div class="flex items-center justify-between px-2 pb-2">
                <h2 class="type-label text-muted">Collections</h2>
                <Button size="icon" aria-label="New request" onClick={() => openNew()}>+</Button>
            </div>
            {/* keyed by name and path, so that a new listing keeps folders closed and the focus in place */}
            <For each={tree().folders} keyed={(folder) => folder.name}>
                {(folder) => (
                    <details open>
                        <summary
                            class={[row, 'list-none gap-1! text-muted [&::-webkit-details-marker]:hidden']}
                            data-menu={Menu.Folder}
                            data-target={folder().name}
                            aria-keyshortcuts="F2 Delete"
                            onKeyDown={(e) => {
                                if (e.key === 'F2') openDialog({kind: 'renameFolder', folder: folder().name});
                                else if (e.key === 'Delete' || e.key === 'Backspace') openDialog({kind: 'deleteFolder', folder: folder().name});
                                else return;
                                e.preventDefault();
                            }}
                        >
                            {/* the arrow reacts to this folder's own details element */}
                            <svg class="size-4 flex-none [details[open]>summary>&]:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="m9 6 6 6-6 6"/>
                            </svg>
                            <span class="min-w-0 truncate">{folder().name}</span>
                        </summary>
                        <For each={folder().requests} keyed={(saved) => saved.path}>
                            {(saved) => <SavedRow saved={saved()} nested/>}
                        </For>
                    </details>
                )}
            </For>
            <For each={tree().loose} keyed={(saved) => saved.path}>
                {(saved) => <SavedRow saved={saved()}/>}
            </For>
            <Show when={empty()}>
                <p class="px-2 text-muted">{query() ? 'No matching requests' : `No saved requests yet. Press ${shortcut('S')} to save one.`}</p>
            </Show>
            <Show when={collectionsError()}>
                <p class="px-2 pt-2 type-small break-words text-danger select-text" role="alert">{collectionsError()}</p>
            </Show>
            <For each={collections().problems ?? []}>
                {(problem) => <p class="px-2 pt-2 type-small break-words text-warning select-text">Could not read {problem}</p>}
            </For>
            <nav class="mt-3 border-t border-border pt-3 text-muted" aria-label="Tools">
                <For each={['History', 'Environments', 'Load tests', 'MCP servers']}>
                    {(name) => <button type="button" class={row}>{name}</button>}
                </For>
            </nav>
        </aside>
    );
}
