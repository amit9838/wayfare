import {createSignal, Show} from "solid-js";
import type {JSX} from "@solidjs/web";

const headings = {
    subtitle: 'type-subtitle text-foreground',
    label: 'type-label text-muted',
};

// How much of a column a panel takes: all that is left, or what it needs up to
// 40%. A folded panel takes only its header.
const sizes = {
    fill: 'min-h-[160px] flex-1',
    part: 'max-h-[40%] min-h-[96px] flex-none',
    auto: 'flex-none',
};

/**
 * A card with a header, one of several stacked in a column. `foldable` makes the
 * title a button that folds it to its header: give it when the column holds
 * more than one. Its children fill the body; a list in it scrolls itself.
 * `open` and `onToggle` let the column know, to give the room to the others.
 */
export function Panel(props: {
    id: string;
    title: string;
    heading?: keyof typeof headings;
    size?: keyof typeof sizes;
    foldable?: boolean;
    open?: boolean;
    onToggle?: (open: boolean) => void;
    /** Shown after the title, in the header. */
    actions?: JSX.Element;
    children: JSX.Element;
}) {
    const [ownOpen, setOwnOpen] = createSignal(true);
    const open = () => !props.foldable || (props.open ?? ownOpen());
    const toggle = () => {
        const next = !open();
        setOwnOpen(next);
        props.onToggle?.(next);
    };
    const body = () => `${props.id}-body`;

    return (
        <section class={['flex flex-col overflow-hidden rounded-lg border border-border bg-surface', open() ? sizes[props.size ?? 'auto'] : 'flex-none']} aria-labelledby={props.id}>
            <div class={['flex min-h-[41px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5', {'border-b border-border': open()}]}>
                <h2 id={props.id} class={['flex min-w-0', headings[props.heading ?? 'subtitle']]}>
                    <Show when={props.foldable} fallback={props.title}>
                        <button
                            type="button"
                            class="focus-ring -ml-1 flex min-w-0 items-center gap-1.5 rounded-sm px-1 text-left"
                            aria-expanded={open() ? 'true' : 'false'}
                            aria-controls={body()}
                            onClick={toggle}
                        >
                            <svg class={['size-3 flex-none text-faint motion-safe:transition-transform', {'-rotate-90': !open()}]} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="m6 9 6 6 6-6"/>
                            </svg>
                            <span class="truncate">{props.title}</span>
                        </button>
                    </Show>
                </h2>
                {props.actions}
            </div>
            {/* a class, not the hidden attribute, which flex would override */}
            <div id={body()} class={['min-h-0 flex-1 flex-col', open() ? 'flex' : 'hidden']}>
                {props.children}
            </div>
        </section>
    );
}
