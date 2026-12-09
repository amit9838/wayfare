import {omit} from "solid-js";
import type {JSX} from "@solidjs/web";

type Props = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    /**
     * primary and secondary (the default) are filled, outline and danger are bordered,
     * ghost has neither. link is underlined text within a line: it takes that
     * line's type, and no size.
     */
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link';
    size?: 'icon' | 'tool' | 'xs' | 'sm' | 'md';
    /** The label in the regular weight, where bold would be heavy beside its neighbours. */
    regular?: boolean;
};

// A disabled button does not answer the pointer, hence enabled: on each hover.
const variants = {
    primary: 'border-transparent bg-accent text-accent-ink enabled:hover:brightness-110',
    secondary: 'border-transparent bg-selected text-foreground/85 enabled:hover:bg-selected-hover',
    outline: 'border-border-strong bg-raised text-foreground/85 enabled:hover:bg-selected',
    ghost: 'border-transparent bg-transparent text-muted enabled:hover:bg-selected enabled:hover:text-foreground',
    danger: 'border-danger/40 bg-raised text-danger enabled:hover:border-danger/70 enabled:hover:bg-danger/10',
    link: 'text-accent underline underline-offset-2 enabled:hover:brightness-110',
};
const labels = {
    primary: 'type-body',
    secondary: 'type-body',
    outline: 'type-body',
    ghost: 'type-small',
    danger: 'type-body',
    link: '', // the type of the line it is in
};
const sizes = {icon: 'size-7', tool: 'size-6', xs: 'h-6 px-2', sm: 'h-7 px-3', md: 'min-h-9 px-4'};

export function Button(props: Props) {
    const rest = omit(props, 'variant', 'size', 'regular', 'class');
    return (
        <button
            type="button"
            {...rest}
            class={[
                'focus-ring inline-flex items-center justify-center gap-1',
                'disabled:cursor-not-allowed disabled:opacity-40',
                variants[props.variant ?? 'secondary'],
                props.regular ? 'type-small' : labels[props.variant ?? 'secondary'],
                props.variant === 'link' ? 'rounded-sm' : ['rounded-md border', sizes[props.size ?? 'md']],
                props.class,
            ]}
        />
    );
}
