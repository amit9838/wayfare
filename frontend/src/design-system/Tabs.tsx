import {For} from "solid-js";
import {StatusDot} from "./StatusDot";

export type Tab<T extends string> = {
    id: T;
    label: string;
    count?: string;
    /** The path of a 24×24 stroke icon drawn before the label. */
    icon?: string;
    /** Draws a tick at the end of the tab, and says what it stands for. */
    tick?: string;
    /** Tints the count's chip green or red, and says what it stands for (read out, and shown as a tooltip). */
    status?: {tone: 'success' | 'warning' | 'danger'; label: string};
    /** Draws a green dot after the label, for a section that holds something, and says what it stands for. */
    dot?: string;
    /** In a column, starts a group pinned to the foot of it, below a divider. */
    end?: boolean;
};

// the tint of the count's chip
const statusLooks = {
    success: 'bg-success/15 text-success',
    warning: 'bg-warning/15 text-warning',
    danger: 'bg-danger/15 text-danger',
};

/** Arrow, Home and End navigation for a role="tablist". Returns the next index. */
export function tabKey(e: KeyboardEvent, index: number, length: number, vertical = false): number | undefined {
    const [back, forward] = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    const next = {[forward]: index + 1, [back]: index - 1, Home: 0, End: length - 1}[e.key];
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
    /** A column down the side, moved through with the up and down arrows. */
    vertical?: boolean;
    /** Boxes that share the width of a bar, as tall as the request tabs. */
    boxed?: boolean;
}) {
    const buttonClass = () => props.boxed
        ? 'focus-ring flex flex-1 items-center justify-center gap-1.5 border-r border-border bg-pane text-muted last:border-r-0 aria-selected:bg-surface aria-selected:text-foreground'
        : [
            'focus-ring rounded-md',
            'text-muted aria-selected:bg-selected aria-selected:text-foreground',
            props.vertical ? 'flex items-center gap-2 px-2.5 py-1 text-left' : 'px-2 py-0.5',
        ];
    return (
        <div
            class={['flex', props.boxed ? 'h-[34px] flex-none border-b border-border' : props.vertical ? 'h-full flex-col gap-1' : 'flex-wrap']}
            role="tablist"
            aria-label={props.label}
            aria-orientation={props.vertical ? 'vertical' : 'horizontal'}
        >
            <For each={props.tabs} keyed={(tab) => tab.id}>
                {(tab, index) => (
                    <button
                        type="button"
                        role="tab"
                        class={[buttonClass(), {'flex items-center': !!tab().dot, 'relative mt-auto before:absolute before:inset-x-0 before:-top-1 before:border-t before:border-border': props.vertical && !!tab().end}]}
                        title={tab().status?.label}
                        aria-selected={props.value === tab().id ? 'true' : 'false'}
                        aria-controls={panelId(props.name, tab().id)}
                        tabindex={props.value === tab().id ? 0 : -1}
                        onClick={() => props.onChange(tab().id)}
                        onKeyDown={(e) => {
                            const next = tabKey(e, index(), props.tabs.length, props.vertical);
                            if (next !== undefined) props.onChange(props.tabs[next].id);
                        }}
                    >
                        {tab().icon ? (
                            <svg class="size-3.5 flex-none opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d={tab().icon}/>
                            </svg>
                        ) : null}
                        {tab().label}
                        {tab().count ? (
                            tab().status
                                ? <span class={['ml-1.5 rounded-full px-1.5', statusLooks[tab().status!.tone]]}>{tab().count}</span>
                                : ` ${tab().count}`
                        ) : null}
                        {tab().dot ? <span class="ml-1.5 flex"><StatusDot tone="success" label={tab().dot}/></span> : null}
                        {tab().status ? <span class="sr-only"> ({tab().status!.label})</span> : null}
                        {tab().tick ? (
                            <svg class="ml-auto size-3.5 flex-none text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label={tab().tick}>
                                <path d="M19 7 10 17l-5-5"/>
                            </svg>
                        ) : null}
                    </button>
                )}
            </For>
        </div>
    );
}
