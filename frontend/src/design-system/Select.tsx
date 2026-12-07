import {For, omit} from "solid-js";
import type {JSX} from "@solidjs/web";
import {control} from "./Input";
import {METHODS, methodColor, type Method} from "./method";

type Props = JSX.SelectHTMLAttributes<HTMLSelectElement> & {size_?: 'sm' | 'md' | 'lg'; tone?: string};

const sizes = {sm: 'h-8', md: 'h-9', lg: 'h-[42px]'};

// WebKit ignores height on the default appearance, so the chevron is drawn here.
export function Select(props: Props) {
    const rest = omit(props, 'class', 'size_', 'tone', 'children');
    return (
        <span class={['relative inline-flex', props.class]}>
            <select
                {...rest}
                class={[control, 'w-full appearance-none bg-surface pr-8 type-body', sizes[props.size_ ?? 'md'], props.tone]}
            >
                {props.children}
            </select>
            <svg class="pointer-events-none absolute top-1/2 right-3 size-3 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                <path d="m6 9 6 6 6-6"/>
            </svg>
        </span>
    );
}

/** The select takes the colour of the chosen method. */
export function MethodSelect(props: {value: Method; onChange: (method: Method) => void; class?: string}) {
    return (
        <Select
            aria-label="Method"
            size_="lg"
            class={props.class}
            tone={['bg-raised type-code font-semibold', methodColor[props.value]].join(' ')}
            value={props.value}
            onChange={(e) => props.onChange(e.currentTarget.value as Method)}
        >
            <For each={METHODS}>{(method) => <option value={method}>{method}</option>}</For>
        </Select>
    );
}
