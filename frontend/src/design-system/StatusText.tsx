import type {JSX} from "@solidjs/web";
import {type ResultVariant, statusText} from "./status";
import {StatusIcon} from "./StatusIcon";

/** A result in words, after its check or cross, both in the variant's colour: "3 passed". */
export function StatusText(props: {variant: ResultVariant; class?: string; children: JSX.Element}) {
    return (
        <span class={['inline-flex items-center gap-1.5', statusText[props.variant], props.class]}>
            <StatusIcon variant={props.variant}/>
            {props.children}
        </span>
    );
}
