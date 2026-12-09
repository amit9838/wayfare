import {createEffect, createSignal, flush, For, Show} from "solid-js";

export type Option<T extends string> = {value: T; class?: string};

const sizes = {xs: 'h-[26px] type-small', sm: 'h-7', md: 'h-9'};
const ITEM = 34; // option height plus the gap after it, in px, used to decide whether the menu fits below

/**
 * Pick one of a short list. Enter, Space or the arrows open it; arrows, Home,
 * End and letters move; Enter picks; Escape, Tab or a click elsewhere close it.
 */
export function Dropdown<T extends string>(props: {
    label: string;
    value: T;
    options: Option<T>[];
    onChange: (value: T) => void;
    size?: keyof typeof sizes;
    /** The left part of a field that draws the border: full height, divider on the right. */
    joined?: boolean;
    /** No border or fill until the pointer is on it, for a choice that doubles as a heading. */
    ghost?: boolean;
    /** The softer `border` edge in place of `border-strong`, and the value in `text-muted`. */
    soft?: boolean;
    /** The path of a 24×24 stroke icon before the value, naming what is picked; the label becomes its tooltip. */
    icon?: string;
    class?: string;
    buttonClass?: string;
}) {
    // Where the menu is drawn. Fixed to the window, so a scrolling pane cannot clip it.
    const [menu, setMenu] = createSignal<{left: string; top: string; 'min-width': string} | null>(null);
    let root!: HTMLDivElement;
    let trigger!: HTMLButtonElement;

    const items = () => Array.from(root.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    const selectedClass = () => props.options.find((o) => o.value === props.value)?.class;

    function open() {
        const box = trigger.getBoundingClientRect();
        const height = props.options.length * ITEM + 6; // padding and border, less one gap
        const below = box.bottom + 4 + height <= window.innerHeight;
        setMenu({
            left: `${box.left}px`,
            top: `${below ? box.bottom + 4 : box.top - 4 - height}px`,
            'min-width': `${box.width}px`,
        });
        flush(); // the options must exist before one can be focused
        items()[Math.max(0, props.options.findIndex((o) => o.value === props.value))]?.focus();
    }

    function close(refocus = true) {
        setMenu(null);
        if (refocus) trigger.focus();
    }

    // While open, a click elsewhere or a window resize closes the menu.
    createEffect(
        () => menu() !== null,
        (isOpen) => {
            if (!isOpen) return;
            const outside = (e: Event) => { if (!root.contains(e.target as Node)) close(false); };
            const resize = () => close(false);
            document.addEventListener('pointerdown', outside);
            window.addEventListener('resize', resize);
            return () => {
                document.removeEventListener('pointerdown', outside);
                window.removeEventListener('resize', resize);
            };
        },
    );

    function onMenuKey(e: KeyboardEvent) {
        const list = items();
        const index = list.indexOf(document.activeElement as HTMLButtonElement);
        const step = {ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: list.length - 1}[e.key];
        if (step !== undefined) {
            e.preventDefault();
            list[(step + list.length) % list.length].focus();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close();
        } else if (e.key === 'Tab') {
            close();
        } else if (e.key.length === 1 && e.key !== ' ') {
            const after = [...list.slice(index + 1), ...list.slice(0, index + 1)];
            after.find((item) => item.textContent?.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
        }
    }

    return (
        <div ref={root} class={['inline-flex', props.class]}>
            <button
                ref={trigger}
                type="button"
                class={[
                    'focus-ring flex w-full items-center justify-between gap-2 text-left',
                    props.joined ? 'h-full rounded-l-[5px] border-r border-border-strong/50 px-3'
                        : ['rounded-md border', sizes[props.size ?? 'md'], props.ghost ? 'border-transparent bg-transparent px-2 hover:bg-selected aria-expanded:bg-selected' : [props.soft ? 'border-border' : 'border-border-strong/50', 'px-3']],
                    props.buttonClass ?? (props.joined ? 'bg-transparent' : !props.ghost && 'bg-field'),
                ]}
                aria-label={`${props.label}: ${props.value}`}
                // an icon says what is chosen only to those who know it
                title={props.icon ? props.label : undefined}
                aria-haspopup="listbox"
                aria-expanded={menu() ? 'true' : 'false'}
                onClick={() => (menu() ? close() : open())}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        open();
                    }
                }}
            >
                <Show when={props.icon}>
                    {(icon) => (
                        <svg class="-mr-0.5 size-3.5 flex-none text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d={icon()}/>
                        </svg>
                    )}
                </Show>
                <span class={['min-w-0 flex-1 truncate', {'text-muted': props.soft}, selectedClass()]}>{props.value}</span>
                <svg class="size-3 flex-none text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                    <path d="m6 9 6 6 6-6"/>
                </svg>
            </button>
            <Show when={menu()}>
                {(position) => (
                    <div role="listbox" aria-label={props.label} class="fixed z-50 flex flex-col gap-1 rounded-md border border-border-strong bg-raised p-1 motion-safe:animate-pop" style={position()} onKeyDown={onMenuKey}>
                        <For each={props.options}>
                            {(option) => (
                                <button
                                    type="button"
                                    role="option"
                                    tabindex={-1}
                                    class="flex h-[30px] w-full items-center justify-between gap-4 rounded-sm px-2 text-left whitespace-nowrap text-foreground outline-none hover:bg-selected focus:bg-selected"
                                    aria-selected={option.value === props.value ? 'true' : 'false'}
                                    onClick={() => {
                                        props.onChange(option.value);
                                        close();
                                    }}
                                >
                                    <span class={option.class}>{option.value}</span>
                                    <svg class={['size-3 flex-none', {invisible: option.value !== props.value}]} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">
                                        <path d="M19 7 10 17l-5-5"/>
                                    </svg>
                                </button>
                            )}
                        </For>
                    </div>
                )}
            </Show>
        </div>
    );
}
