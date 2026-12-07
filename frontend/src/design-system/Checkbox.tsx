import {omit} from "solid-js";
import type {JSX} from "@solidjs/web";

/** A native checkbox, drawn here because WebKit does not reliably apply accent-color. */
export function Checkbox(props: JSX.InputHTMLAttributes<HTMLInputElement>) {
    const rest = omit(props, 'class');
    return (
        <span class={['relative inline-flex size-3.5 align-middle', props.class]}>
            <input
                {...rest}
                type="checkbox"
                class="focus-ring peer size-full cursor-pointer appearance-none rounded-sm border border-faint bg-transparent hover:border-muted checked:border-accent checked:bg-accent"
            />
            <svg class="pointer-events-none absolute inset-0 hidden size-full text-accent-ink peer-checked:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 7 10 17l-5-5"/>
            </svg>
        </span>
    );
}
