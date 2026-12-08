import {Show} from "solid-js";
import type {JSX} from "@solidjs/web";
import {Logo} from "../design-system";

/** The icon in the middle of the room there is, and a message under it that does not move it. */
export function EmptyResponse(props: {icon: boolean; class?: string; style?: JSX.CSSProperties; children: JSX.Element}) {
    return (
        <div class={['grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto_1fr] justify-items-center px-3', props.class]} style={props.style}>
            <div class="row-start-2 flex">
                <Show when={props.icon}>
                    <Logo faded/>
                </Show>
            </div>
            <div class="row-start-3 max-w-full pt-4">{props.children}</div>
        </div>
    );
}
