import type {JSX} from "@solidjs/web";

/**
 * What went wrong, as a sentence where the user acted: under a field, a form or a list.
 * Read out when it appears, and selectable so it can be copied.
 */
export function ErrorText(props: {class?: string; children: JSX.Element}) {
    return (
        <p class={['type-small break-words text-danger select-text', props.class]} role="alert">
            {props.children}
        </p>
    );
}
