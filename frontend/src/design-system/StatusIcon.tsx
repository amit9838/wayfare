const tones = {
    success: {colour: 'text-success', path: 'M20 6 9 17l-5-5'}, // a check
    danger: {colour: 'text-danger', path: 'M18 6 6 18M6 6l12 12'}, // a cross
    warning: {colour: 'text-warning', path: 'M10.3 4 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0M12 9v4M12 17h.01'}, // a triangle
};

/**
 * A green check or a red cross, for a result that passed or failed; an amber
 * triangle for a warning. Colour and
 * shape say it twice, but still give it a `label` when no text beside it says
 * the same; without one it is hidden from screen readers.
 */
export function StatusIcon(props: {tone: keyof typeof tones; label?: string}) {
    return (
        <svg
            class={['size-3.5 flex-none', tones[props.tone].colour]}
            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
            role={props.label ? 'img' : undefined}
            aria-label={props.label}
            aria-hidden={props.label ? undefined : 'true'}
        >
            {props.label ? <title>{props.label}</title> : null}
            <path d={tones[props.tone].path}/>
        </svg>
    );
}
