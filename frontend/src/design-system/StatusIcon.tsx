import {Icon, IconName} from "./Icon";

const variants = {
    success: {colour: 'text-success', icon: IconName.CheckBold}, // a check
    danger: {colour: 'text-danger', icon: IconName.CloseBold}, // a cross
    warning: {colour: 'text-warning', icon: IconName.WarningBold}, // a triangle
};

/**
 * A green check or a red cross, for a result that passed or failed; an amber
 * triangle for a warning. Colour and
 * shape say it twice, but still give it a `label` when no text beside it says
 * the same; without one it is hidden from screen readers.
 */
export function StatusIcon(props: {variant: keyof typeof variants; label?: string}) {
    return (
        // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is img whenever there is a label
        <span class="inline-flex flex-none" role={props.label ? 'img' : undefined} aria-label={props.label} title={props.label}>
            <Icon name={variants[props.variant].icon} size="sm" class={variants[props.variant].colour}/>
        </span>
    );
}
