import {Show} from "solid-js";
import type {JSX} from "@solidjs/web";

/**
 * A figure with its name above it: a count, a time. `unit` follows the value in
 * smaller, muted type ("/ 15 passed"); `note` is a line under it.
 */
export function Stat(props: {label: string; value: JSX.Element; unit?: string; note?: JSX.Element; mono?: boolean; class?: string}) {
    return (
        <div class={['flex min-w-0 flex-col', props.class]}>
            <span class="type-label text-faint">{props.label}</span>
            <span class={['truncate type-subtitle', {'font-mono font-medium': props.mono}]}>
                {props.value}
                <Show when={props.unit}>
                    <span class="type-small text-muted"> {props.unit}</span>
                </Show>
            </span>
            <Show when={props.note}>
                <span class="truncate type-small text-faint">{props.note}</span>
            </Show>
        </div>
    );
}
