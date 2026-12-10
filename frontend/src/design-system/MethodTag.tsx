import {methodColor, type Method} from "./method";

/**
 * The widths that line methods up in a column, "DELETE" the longest: `sm` in a
 * list row (sidebar, history, command palette), `md` in a runner table.
 */
const widths = {
    sm: 'w-[38px] flex-none',
    md: 'w-[52px] flex-none',
};

export function MethodTag(props: {method: Method; width?: keyof typeof widths; class?: string}) {
    return <span class={['type-code-sm font-semibold', methodColor[props.method], props.width && widths[props.width], props.class]}>{props.method}</span>;
}
