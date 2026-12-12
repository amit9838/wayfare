import type {StatusVariant} from "./status";

// text-* too, as the glow is drawn in the current colour
const variants: Record<StatusVariant, string> = {
    success: 'bg-success text-success',
    warning: 'bg-warning text-warning',
    danger: 'bg-danger text-danger',
    info: 'bg-info text-info',
    muted: 'bg-muted text-muted',
};

const sizes = {sm: 'size-1.5', md: 'size-2'};

/**
 * A small round indicator in a status colour. `glow` adds a soft halo of the
 * same colour, only for what needs attention at once, such as a failure.
 * Colour alone says nothing: give it a `label` when no text beside it says the
 * same, and it is announced as an image; without one it is hidden from screen
 * readers.
 */
export function StatusDot(props: {variant: StatusVariant; size?: keyof typeof sizes; label?: string; dim?: boolean; glow?: boolean}) {
    return (
        // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is img whenever there is a label
        <span
            class={['flex-none rounded-full', sizes[props.size ?? 'sm'], variants[props.variant], {'opacity-45': props.dim, 'shadow-[0_0_6px_currentColor]': props.glow}]}
            role={props.label ? 'img' : undefined}
            aria-label={props.label}
            aria-hidden={props.label ? undefined : 'true'}
            title={props.label}
        />
    );
}
