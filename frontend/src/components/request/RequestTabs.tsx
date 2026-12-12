import {createEffect, For, Show} from "solid-js";
import {Icon, IconName, MethodTag, methodBorder, StatusDot, tabKey} from "../../design-system";
import {shortcut} from "../../lib/platform";
import {Menu} from "../../menus";
import {closeRunner, Phase, runners, runnerTitle} from "../../runner";
import {active, askClose, askRename, holdsWork, nameOf, openNew, save, show, showRunner, state} from "../../store";

/** Show the tab at a place in the strip, request tabs first and then runner tabs. */
function showAt(index: number) {
    if (index < state.open.length) show(state.open[index].id);
    else showRunner(runners.open[index - state.open.length]?.id);
}

const STRIP_ID = 'request-tabs';

/** Focus the tab shown, once a dialog has closed and given the focus back. */
export const focusShownTab = () => requestAnimationFrame(() => {
    document.getElementById(STRIP_ID)?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
});

const tabCount = () => state.open.length + runners.open.length;
const requestShown = (id: number) => state.activeId === id && state.runner === undefined;

export function RequestTabs() {
    let strip!: HTMLDivElement;

    // Keeps the selected tab in view when there are more tabs than fit. The tab count is
    // watched too, as closing a tab to its left moves it.
    createEffect(
        () => [state.activeId, state.runner, tabCount()],
        () => {
            const tab = strip.querySelector('[role="tab"][aria-selected="true"]')?.parentElement;
            if (!tab) return;
            // Reports once as it starts, and again when the strip narrows (the window or the
            // sidebar is resized) or the tab widens (a longer name, the unsaved dot).
            const observer = new ResizeObserver(() => tab.scrollIntoView({block: 'nearest', inline: 'nearest'}));
            observer.observe(strip);
            observer.observe(tab);
            return () => observer.disconnect();
        },
    );

    return (
        <div class="flex h-[34px] flex-none border-b border-border bg-surface">
            <div ref={strip} id={STRIP_ID} class="flex min-w-0 overflow-x-auto" role="tablist" aria-label="Open requests">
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
                                    <StatusDot variant="muted" label="Unsaved changes"/>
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
                                <Icon name={IconName.Close} size="sm"/>
                            </button>
                        </div>
                    )}
                </For>
                <For each={runners.open}>
                    {(runner, index) => {
                        const shown = () => state.runner === runner.id;
                        const name = () => runnerTitle(runner);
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
                                    <Icon name={IconName.Play} size="xs" class="text-accent"/>
                                    <span class="max-w-[220px] truncate">{name()}</span>
                                    <Show when={runner.phase === Phase.Running}>
                                        <StatusDot variant="info" label={runner.paused ? 'Paused' : 'Running'}/>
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
                                    <Icon name={IconName.Close} size="sm"/>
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
                <Icon name={IconName.Save} size="sm"/>
                Save
            </button>
        </div>
    );
}
