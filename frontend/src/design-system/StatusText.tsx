import type {JSX} from "@solidjs/web";
import {StatusIcon} from "./StatusIcon";

const colours = {
    success: 'text-success',
    danger: 'text-danger',
};

/** A result in words, after its check or cross, both in the tone's colour: "3 passed". */
export function StatusText(props: {tone: keyof typeof colours; class?: string; children: JSX.Element}) {
    return (
        <span class={['inline-flex items-center gap-1.5', colours[props.tone], props.class]}>
            <StatusIcon tone={props.tone}/>
            {props.children}
        </span>
    );
}
