import {StatusDot} from "./StatusDot";

const variants = {
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
    info: 'rounded-full bg-selected px-2 py-0.5 text-info',
};

/** A dot and a label, never one without the other. */
export function StatusBadge(props: {variant: keyof typeof variants; label: string}) {
    return (
        <span class={['inline-flex items-center gap-2 type-body-strong', variants[props.variant]]}>
            <StatusDot variant={props.variant} size="md"/>
            {props.label}
        </span>
    );
}
