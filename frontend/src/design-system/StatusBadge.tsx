import {type StatusVariant, statusText} from "./status";
import {StatusDot} from "./StatusDot";

// the text colour, except that `info` is also drawn as a pill
const variants: Record<StatusVariant, string> = {
    ...statusText,
    info: 'rounded-full bg-selected px-2 py-0.5 text-info',
};

/** A dot and a label, never one without the other. */
export function StatusBadge(props: {variant: StatusVariant; label: string}) {
    return (
        <span class={['inline-flex items-center gap-2 type-body-strong', variants[props.variant]]}>
            <StatusDot variant={props.variant} size="md"/>
            {props.label}
        </span>
    );
}
