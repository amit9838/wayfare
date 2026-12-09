const tones = {
    success: 'bg-success text-success shadow-[0_0_6px_currentColor]',
    warning: 'bg-warning text-warning shadow-[0_0_6px_currentColor]',
    danger: 'bg-danger text-danger shadow-[0_0_6px_currentColor]',
    info: 'bg-info text-info shadow-[0_0_6px_currentColor]',
    // a plain mark, such as "unsaved": no glow
    muted: 'bg-muted',
};

const sizes = {sm: 'size-1.5', md: 'size-2'};

/**
 * A small round indicator in a status colour, with a soft glow of the same
 * colour so that it reads on a dark ground. Colour alone says nothing: give it
 * a `label` when no text beside it says the same, and it is announced as an
 * image; without one it is hidden from screen readers.
 */
export function StatusDot(props: {tone: keyof typeof tones; size?: keyof typeof sizes; label?: string; dim?: boolean}) {
    return (
        <span
            class={['flex-none rounded-full', sizes[props.size ?? 'sm'], tones[props.tone], {'opacity-45': props.dim}]}
            role={props.label ? 'img' : undefined}
            aria-label={props.label}
            aria-hidden={props.label ? undefined : 'true'}
            title={props.label}
        />
    );
}
