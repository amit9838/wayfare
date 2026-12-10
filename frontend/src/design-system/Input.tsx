import {omit, type ParentProps} from "solid-js";
import type {JSX} from "@solidjs/web";

const control = 'focus-field rounded-md border px-3 aria-invalid:border-danger';

export function Input(props: JSX.InputHTMLAttributes<HTMLInputElement>) {
    const rest = omit(props, 'class');
    return <input autocomplete="off" {...rest} class={[control, 'min-h-9 type-code placeholder:text-faint', 'border-border bg-field', props.class]}/>;
}

/** A label above its control. */
export function Field(props: ParentProps<{label: string; class?: string}>) {
    return (
        // biome-ignore lint/a11y/noLabelWithoutControl: the control is in the children
        <label class={['flex flex-col gap-2 type-small text-muted', props.class]}>
            {props.label}
            {props.children}
        </label>
    );
}
