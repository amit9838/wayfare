import {For} from "solid-js";

export type Tab<T extends string> = {id: T; label: string; count?: string};

/** Arrow, Home and End navigation for a role="tablist". Returns the next index. */
export function tabKey(e: KeyboardEvent, index: number, length: number): number | undefined {
    const next = {ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: length - 1}[e.key];
    if (next === undefined) return undefined;
    e.preventDefault();
    const target = (next + length) % length;
    const list = (e.currentTarget as HTMLElement).closest('[role="tablist"]');
    list?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
    return target;
}

/** The id that ties a tab to its panel. */
export const panelId = (name: string, id: string) => `${name}-${id}`;

/** Panels are the caller's: give each one id={panelId(name, tab.id)}. */
export function Tabs<T extends string>(props: {
    name: string;
    label: string;
    tabs: Tab<T>[];
    value: T;
    onChange: (id: T) => void;
}) {
    return (
        <div class="flex flex-wrap" role="tablist" aria-label={props.label}>
            <For each={props.tabs} keyed={(tab) => tab.id}>
                {(tab, index) => (
                    <button
                        type="button"
                        role="tab"
                        class="focus-ring rounded-md px-2.5 py-1 text-muted aria-selected:bg-selected aria-selected:text-foreground"
                        aria-selected={props.value === tab().id ? 'true' : 'false'}
                        aria-controls={panelId(props.name, tab().id)}
                        tabindex={props.value === tab().id ? 0 : -1}
                        onClick={() => props.onChange(tab().id)}
                        onKeyDown={(e) => {
                            const next = tabKey(e, index(), props.tabs.length);
                            if (next !== undefined) props.onChange(props.tabs[next].id);
                        }}
                    >
                        {tab().label}{tab().count ? ` ${tab().count}` : ''}
                    </button>
                )}
            </For>
        </div>
    );
}
