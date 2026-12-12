import {createEffect, createSignal, For, Show} from "solid-js";
import type {JSX} from "@solidjs/web";
import {Icon, IconName, MethodTag, methodBorder, RowAction, StatusDot, tabKey} from "../../design-system";
import {isRenameKey, Key} from "../../shortcuts";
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

/** A tab of the strip, for a request or a runner. */
function StripTab(props: {
    /** Its right-click menu, and what the menu acts on. */
    menu: Menu;
    target: number;
    /** Where it is in the strip, for the arrow keys. */
    position: number;
    shown: boolean;
    /** The line along its top while it is shown: the request's method colour, or the accent. */
    mark: string;
    name: string;
    /** Before the name: the method, or the runner's icon. */
    lead: JSX.Element;
    /** After the name: unsaved work, or a run going on. */
    status: JSX.Element;
    onShow: () => void;
    onClose: () => void;
    /** A request's: F2 or a double click renames it. */
    onRename?: () => void;
}) {
    // A tab is as wide as what it holds, up to 196px (a New Request tab and 40% more); past that
    // the name gives way (min-w-0 lets it shrink) and fades out on its right.
    let name!: HTMLSpanElement;
    const [clipped, setClipped] = createSignal(false);
    // CSS cannot tell whether text overflows, so the name is checked when it changes and when its
    // box resizes (the observer also reports once as it starts). A short name is never faded.
    createEffect(
        () => props.name,
        () => {
            const observer = new ResizeObserver(() => setClipped(name.scrollWidth > name.clientWidth));
            observer.observe(name);
            return () => observer.disconnect();
        },
    );
    return (
        <div
            data-menu={props.menu}
            data-target={props.target}
            class={['group relative flex max-w-[196px] flex-none border-t-2 border-r border-r-border', props.shown ? [props.mark, 'bg-pane'] : 'border-t-transparent']}
        >
            <button
                type="button"
                role="tab"
                class="focus-ring flex min-w-0 items-center gap-1 pr-7 pl-2.5 whitespace-nowrap text-muted aria-selected:text-foreground"
                aria-selected={props.shown ? 'true' : 'false'}
                tabindex={props.shown ? 0 : -1}
                aria-keyshortcuts={props.onRename ? Key.Rename : undefined}
                onClick={() => props.onShow()}
                onDblClick={() => props.onRename?.()}
                onKeyDown={(e) => {
                    if (props.onRename && isRenameKey(e)) {
                        e.preventDefault();
                        props.onRename();
                        return;
                    }
                    const next = tabKey(e, props.position, tabCount());
                    if (next !== undefined) showAt(next);
                }}
            >
                {props.lead}
                <span ref={name} class={['min-w-0 overflow-hidden', {'mask-r-from-[calc(100%-24px)]': clipped()}]}>{props.name}</span>
                {props.status}
            </button>
            {/* always there on the shown tab, and on the others under the pointer or the focus */}
            <RowAction
                icon={IconName.Close}
                label={`Close ${props.name}`}
                title={props.shown ? `Close (${Key.Close})` : 'Close'}
                reveal={props.shown ? 'always' : 'hover'}
                class="absolute top-1/2 right-1 -translate-y-1/2"
                onClick={() => props.onClose()}
            />
        </div>
    );
}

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
                        <StripTab
                            menu={Menu.Tab}
                            target={request.id}
                            position={index()}
                            shown={requestShown(request.id)}
                            mark={methodBorder[request.method]}
                            name={nameOf(request)}
                            lead={<MethodTag method={request.method}/>}
                            status={<Show when={holdsWork(request)}><StatusDot variant="muted" label="Unsaved changes"/></Show>}
                            onShow={() => show(request.id)}
                            onClose={() => askClose(request.id)}
                            onRename={() => askRename(request.id)}
                        />
                    )}
                </For>
                <For each={runners.open}>
                    {(runner, index) => (
                        <StripTab
                            menu={Menu.Runner}
                            target={runner.id}
                            position={state.open.length + index()}
                            shown={state.runner === runner.id}
                            mark="border-t-accent"
                            name={runnerTitle(runner)}
                            // its margin makes up the 6px a method tag's own width leaves
                            lead={<Icon name={IconName.Play} size="xs" class="mr-0.5 text-accent"/>}
                            status={<Show when={runner.phase === Phase.Running}><StatusDot variant="info" label={runner.paused ? 'Paused' : 'Running'}/></Show>}
                            onShow={() => showRunner(runner.id)}
                            onClose={() => closeRunner(runner.id)}
                        />
                    )}
                </For>
            </div>
            <button type="button" class="focus-ring border-r border-border px-4 text-muted" aria-label="New tab" title={`New tab (${Key.NewTab})`} onClick={() => openNew()}>+</button>
            {/*
              Saves the selected tab. The full height of the bar, like the tabs. Muted while there is
              nothing to lose, but not disabled, so that it keeps the focus after saving.
            */}
            <button
                type="button"
                class={['focus-ring ml-auto flex flex-none items-center gap-1.5 border-l border-border px-4 type-body-strong', holdsWork(active()) && state.runner === undefined ? 'bg-raised text-foreground hover:bg-selected' : 'text-muted']}
                title={`Save (${Key.Save})`}
                // a runner tab has nothing to save
                onClick={() => { if (state.runner === undefined) void save(); }}
            >
                <Icon name={IconName.Save} size="sm"/>
                Save
            </button>
        </div>
    );
}
