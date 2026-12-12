import {Icon, IconName} from "./Icon";
import {type ResultVariant, statusText} from "./status";

const icons: Record<ResultVariant, IconName> = {
    success: IconName.CheckBold, // a check
    danger: IconName.CloseBold, // a cross
    warning: IconName.WarningBold, // a triangle
};

/**
 * A green check or a red cross, for a result that passed or failed; an amber
 * triangle for a warning. Colour and
 * shape say it twice, but still give it a `label` when no text beside it says
 * the same; without one it is hidden from screen readers.
 */
export function StatusIcon(props: {variant: ResultVariant; label?: string}) {
    return (
        // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is img whenever there is a label
        <span class="inline-flex flex-none" role={props.label ? 'img' : undefined} aria-label={props.label} title={props.label}>
            <Icon name={icons[props.variant]} size="sm" class={statusText[props.variant]}/>
        </span>
    );
}
