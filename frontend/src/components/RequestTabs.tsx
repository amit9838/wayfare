import {For, Show} from "solid-js";
import {MethodTag, methodBorder, StatusDot, tabKey} from "../design-system";
import {shortcut} from "../lib/platform";
import {Menu} from "../menus";
import {closeRunner, Phase, PLAY_ICON, runnerName, runners} from "../runner";
import {active, askClose, askRename, holdsWork, nameOf, openNew, save, show, showRunner, state} from "../store";

const CLOSE_ICON = 'M18 6 6 18M6 6l12 12';

/** Show the tab at a place in the strip, request tabs first and then runner tabs. */
function showAt(index: number) {
    if (index < state.open.length) show(state.open[index].id);
    else showRunner(runners.open[index - state.open.length]?.id);
}

const tabCount = () => state.open.length + runners.open.length;
const requestShown = (id: number) => state.activeId === id && state.runner === undefined;

export function RequestTabs() {
    return (
        <div class="flex h-[34px] flex-none border-b border-border bg-surface">
            <div class="flex min-w-0 overflow-x-auto" role="tablist" aria-label="Open requests">
                <For each={state.open}>
                    {(request, index) => (
                        <div
                            data-menu={Menu.Tab}
                            data-target={request.id}
                            class={['group relative flex flex-none border-t-2 border-r border-r-border', requestShown(request.id) ? [methodBorder[request.method], 'bg-pane'] : 'border-t-transparent']}
                        >
                            <button
                                type="button"
                                role="tab"
                                class="focus-ring flex items-center gap-1 pr-7 pl-2.5 whitespace-nowrap text-muted aria-selected:text-foreground"
                                aria-selected={requestShown(request.id) ? 'true' : 'false'}
                                tabindex={requestShown(request.id) ? 0 : -1}
                                aria-keyshortcuts="F2"
                                onClick={() => show(request.id)}
                                onDblClick={() => askRename(request.id)}
                                onKeyDown={(e) => {
                                    if (e.key === 'F2') {
                                        e.preventDefault();
                                        askRename(request.id);
                                        return;
                                    }
                                    const next = tabKey(e, index(), tabCount());
                                    if (next !== undefined) showAt(next);
                                }}
                            >
                                <MethodTag method={request.method}/>
                                <span class="max-w-[220px] truncate">{nameOf(request)}</span>
                                <Show when={holdsWork(request)}>
                                    <StatusDot tone="muted" label="Unsaved changes"/>
                                </Show>
                            </button>
                            <button
                                type="button"
                                // always there on the selected tab, and on the others under the pointer or the focus
                                class={[
                                    'focus-ring absolute top-1/2 right-1 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-faint hover:bg-selected hover:text-foreground',
                                    {'opacity-0 group-hover:opacity-100 focus-visible:opacity-100': !requestShown(request.id)},
                                ]}
                                aria-label={`Close ${nameOf(request)}`}
                                title={requestShown(request.id) ? `Close (${shortcut('W')})` : 'Close'}
                                onClick={() => askClose(request.id)}
                            >
                                <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                                    <path d={CLOSE_ICON}/>
                                </svg>
                            </button>
                        </div>
                    )}
                </For>
                <For each={runners.open}>
                    {(runner, index) => {
                        const shown = () => state.runner === runner.id;
                        const name = () => `Run · ${runnerName(runner)}`;
                        return (
                            <div
                                data-menu={Menu.Runner}
                                data-target={runner.id}
                                class={['group relative flex flex-none border-t-2 border-r border-r-border', shown() ? 'border-t-accent bg-pane' : 'border-t-transparent']}
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    class="focus-ring flex items-center gap-1.5 pr-7 pl-2.5 whitespace-nowrap text-muted aria-selected:text-foreground"
                                    aria-selected={shown() ? 'true' : 'false'}
                                    tabindex={shown() ? 0 : -1}
                                    onClick={() => showRunner(runner.id)}
                                    onKeyDown={(e) => {
                                        const next = tabKey(e, state.open.length + index(), tabCount());
                                        if (next !== undefined) showAt(next);
                                    }}
                                >
                                    <svg class="size-2.5 flex-none text-accent" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={PLAY_ICON}/></svg>
                                    <span class="max-w-[220px] truncate">{name()}</span>
                                    <Show when={runner.phase === Phase.Running}>
                                        <StatusDot tone="info" label={runner.paused ? 'Paused' : 'Running'}/>
                                    </Show>
                                </button>
                                <button
                                    type="button"
                                    class={[
                                        'focus-ring absolute top-1/2 right-1 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-faint hover:bg-selected hover:text-foreground',
                                        {'opacity-0 group-hover:opacity-100 focus-visible:opacity-100': !shown()},
                                    ]}
                                    aria-label={`Close ${name()}`}
                                    title={shown() ? `Close (${shortcut('W')})` : 'Close'}
                                    onClick={() => closeRunner(runner.id)}
                                >
                                    <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                                        <path d={CLOSE_ICON}/>
                                    </svg>
                                </button>
                            </div>
                        );
                    }}
                </For>
            </div>
            <button type="button" class="focus-ring border-r border-border px-4 text-muted" aria-label="New tab" title={`New tab (${shortcut('T')})`} onClick={() => openNew()}>+</button>
            {/*
              Saves the selected tab. The full height of the bar, like the tabs. Muted while there is
              nothing to lose, but not disabled, so that it keeps the focus after saving.
            */}
            <button
                type="button"
                class={['focus-ring ml-auto flex flex-none items-center gap-1.5 border-l border-border px-4 type-body-strong', holdsWork(active()) && state.runner === undefined ? 'bg-raised text-foreground hover:bg-selected' : 'text-muted']}
                title={`Save (${shortcut('S')})`}
                // a runner tab has nothing to save
                onClick={() => { if (state.runner === undefined) void save(); }}
            >
                <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                    <path d="M17 21v-8H7v8M7 3v5h8"/>
                </svg>
                Save
            </button>
        </div>
    );
}
