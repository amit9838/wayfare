import {StatusDot} from "./StatusDot";

const tones = {
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
    info: 'rounded-full bg-selected px-2 py-0.5 text-info',
};

/** A dot and a label, never one without the other. */
export function StatusBadge(props: {tone: keyof typeof tones; label: string}) {
    return (
        <span class={['inline-flex items-center gap-2 type-body-strong', tones[props.tone]]}>
            <StatusDot tone={props.tone} size="md"/>
            {props.label}
        </span>
    );
}
