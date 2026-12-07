import {omit, type ParentProps} from "solid-js";
import type {JSX} from "@solidjs/web";

/** Look shared by Input and Select, so a row mixing both lines up. */
export const control = 'focus-ring rounded-md border border-border-strong px-3 aria-invalid:border-danger';

export function Input(props: JSX.InputHTMLAttributes<HTMLInputElement>) {
    const rest = omit(props, 'class');
    return <input autocomplete="off" {...rest} class={[control, 'min-h-9 bg-surface type-code placeholder:text-faint', props.class]}/>;
}

/** A label above its control. */
export function Field(props: ParentProps<{label: string; class?: string}>) {
    return (
        <label class={['flex flex-col gap-2 type-small text-muted', props.class]}>
            {props.label}
            {props.children}
        </label>
    );
}
