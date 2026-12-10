import type {JSX} from "@solidjs/web";
import {Icon, IconName} from "./Icon";

/**
 * A view waiting on Go: a spinner and what is being loaded ("Loading history…").
 * Said by a screen reader as it appears.
 */
export function Loading(props: {class?: string; children: JSX.Element}) {
    return (
        <p class={['flex items-center gap-2 type-small text-faint', props.class]} role="status">
            <Icon name={IconName.Spinner} size="sm" class="animate-spin motion-reduce:animate-none"/>
            {props.children}
        </p>
    );
}
