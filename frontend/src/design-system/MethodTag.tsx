import {methodColor, type Method} from "./method";

export function MethodTag(props: {method: Method; class?: string}) {
    return <span class={['type-code-sm font-semibold', methodColor[props.method], props.class]}>{props.method}</span>;
}
