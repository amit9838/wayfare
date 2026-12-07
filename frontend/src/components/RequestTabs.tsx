import {For} from "solid-js";
import {MethodTag, methodBorder, tabKey} from "../design-system";
import {Menu} from "../menus";
import {close, openNew, show, state} from "../store";

export function RequestTabs() {
    return (
        <div class="flex h-[34px] flex-none border-b border-border bg-surface">
            <div class="flex min-w-0 overflow-x-auto" role="tablist" aria-label="Open requests">
                <For each={state.open}>
                    {(request, index) => (
                        <div
                            data-menu={Menu.Tab}
                            data-target={request.id}
                            class={['group relative flex flex-none border-t-2 border-r border-r-border', state.activeId === request.id ? [methodBorder[request.method], 'bg-ground'] : 'border-t-transparent']}
                        >
                            <button
                                type="button"
                                role="tab"
                                class="focus-ring flex items-center gap-1 pr-5 pl-4 whitespace-nowrap text-muted aria-selected:text-foreground"
                                aria-selected={state.activeId === request.id ? 'true' : 'false'}
                                tabindex={state.activeId === request.id ? 0 : -1}
                                onClick={() => show(request.id)}
                                onKeyDown={(e) => {
                                    const next = tabKey(e, index(), state.open.length);
                                    if (next !== undefined) show(state.open[next].id);
                                }}
                            >
                                <MethodTag method={request.method}/>
                                {request.name}
                            </button>
                            <button
                                type="button"
                                class="focus-ring absolute top-1/2 right-0.5 -translate-y-1/2 rounded-sm px-1 leading-none text-faint opacity-0 group-hover:opacity-100 hover:bg-selected hover:text-foreground focus-visible:opacity-100"
                                aria-label={`Close ${request.name}`}
                                onClick={() => close(request.id)}
                            >
                                ×
                            </button>
                        </div>
                    )}
                </For>
            </div>
            <button type="button" class="focus-ring border-r border-border px-4 text-muted" aria-label="New tab" onClick={() => openNew()}>+</button>
        </div>
    );
}
