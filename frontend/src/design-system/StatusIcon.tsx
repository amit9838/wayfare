const tones = {
    success: {colour: 'text-success', path: 'M20 6 9 17l-5-5'}, // a check
    danger: {colour: 'text-danger', path: 'M18 6 6 18M6 6l12 12'}, // a cross
};

/**
 * A green check or a red cross, for a result that passed or failed. Colour and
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
