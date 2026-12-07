import {omit} from "solid-js";
import type {JSX} from "@solidjs/web";

type Props = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    /** primary and secondary (the default) are filled, outline and danger are bordered, ghost has neither. */
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'icon' | 'sm' | 'md';
    /** The label in the regular weight, where bold would be heavy beside its neighbours. */
    regular?: boolean;
};

// A disabled button does not answer the pointer, hence enabled: on each hover.
const variants = {
    primary: 'border-transparent bg-accent text-accent-ink enabled:hover:brightness-110',
    secondary: 'border-transparent bg-selected text-foreground enabled:hover:bg-selected-hover',
    outline: 'border-border-strong bg-raised text-foreground enabled:hover:bg-selected',
    ghost: 'border-transparent bg-transparent text-muted enabled:hover:bg-selected enabled:hover:text-foreground',
    danger: 'border-danger/40 bg-raised text-danger enabled:hover:border-danger/70 enabled:hover:bg-danger/10',
};
const labels = {
    primary: 'type-body-strong',
    secondary: 'type-body-strong',
    outline: 'type-body-strong',
    ghost: 'type-small',
    danger: 'type-body-strong',
};
const sizes = {icon: 'size-7', sm: 'h-7 px-3', md: 'min-h-9 px-4'};

export function Button(props: Props) {
    const rest = omit(props, 'variant', 'size', 'regular', 'class');
    return (
        <button
            type="button"
            {...rest}
            class={[
                'focus-ring inline-flex items-center justify-center gap-1 rounded-md border',
                'disabled:cursor-not-allowed disabled:opacity-40',
                variants[props.variant ?? 'secondary'],
                props.regular ? 'type-small' : labels[props.variant ?? 'secondary'],
                sizes[props.size ?? 'md'],
                props.class,
            ]}
        />
    );
}
