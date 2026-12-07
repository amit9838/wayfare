import {For, Show} from "solid-js";
import {Button, MethodTag} from "../design-system";
import {filterTree, isFolder, type Node} from "../lib/tree";
import {Menu} from "../menus";
import {collections} from "../sample";
import {active, openNew} from "../store";

const row = 'focus-ring flex min-h-[30px] w-full items-center gap-2 rounded-md px-2 text-left hover:bg-raised';
const indent = ['pl-2', 'pl-5', 'pl-8', 'pl-11'];

function TreeNode(props: {node: Node; depth: number; searching: boolean}) {
    const pad = () => indent[Math.min(props.depth, indent.length - 1)];
    return (
        <Show
            when={isFolder(props.node) && props.node}
            fallback={
                <button
                    type="button"
                    class={[row, pad(), 'aria-[current=true]:bg-selected']}
                    data-menu={Menu.Request}
                    data-target={isFolder(props.node) ? undefined : props.node.file}
                    aria-current={!isFolder(props.node) && active().source?.file === props.node.file ? 'true' : 'false'}
                    onClick={() => !isFolder(props.node) && openNew(props.node)}
                >
                    <Show when={!isFolder(props.node) && props.node}>
                        {(request) => <><MethodTag method={request().method} class="w-[38px] flex-none"/>{request().name}</>}
                    </Show>
                </button>
            }
        >
            {(folder) => (
                <details class="group" open={!folder().closed || props.searching}>
                    <summary class={[row, pad(), 'list-none gap-1! text-muted [&::-webkit-details-marker]:hidden']}>
                        {/* the arrow reacts to this folder's own details element */}
                        <svg class="size-4 flex-none [details[open]>summary>&]:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="m9 6 6 6-6 6"/>
                        </svg>
                        {folder().name}
                    </summary>
                    <For each={folder().items}>
                        {(child) => <TreeNode node={child} depth={props.depth + 1} searching={props.searching}/>}
                    </For>
                </details>
            )}
        </Show>
    );
}

export function Sidebar(props: {query: string}) {
    const query = () => props.query.trim().toLowerCase();
    return (
        <aside class="min-h-0 overflow-auto border-r border-border bg-surface px-2 py-3">
            <div class="flex items-center justify-between px-2 pb-2">
                <h2 class="type-label text-muted">Collections</h2>
                <Button size="icon" aria-label="New request" onClick={() => openNew()}>+</Button>
            </div>
            <For each={filterTree(collections, query())} fallback={<p class="px-2 text-muted">No matching requests</p>}>
                {(node) => <TreeNode node={node} depth={0} searching={query() !== ''}/>}
            </For>
            <nav class="mt-3 border-t border-border pt-3 text-muted" aria-label="Tools">
                <For each={['History', 'Environments', 'Load tests', 'MCP servers']}>
                    {(name) => <button type="button" class={row}>{name}</button>}
                </For>
            </nav>
        </aside>
    );
}
