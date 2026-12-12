import type {JSX} from "@solidjs/web";
import {StatusIcon} from "./StatusIcon";

const colours = {
    success: 'text-success',
    danger: 'text-danger',
};

/** A result in words, after its check or cross, both in the variant's colour: "3 passed". */
export function StatusText(props: {variant: keyof typeof colours; class?: string; children: JSX.Element}) {
    return (
        <span class={['inline-flex items-center gap-1.5', colours[props.variant], props.class]}>
            <StatusIcon variant={props.variant}/>
            {props.children}
        </span>
    );
}
