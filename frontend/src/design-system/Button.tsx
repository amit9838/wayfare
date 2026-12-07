import {omit} from "solid-js";
import type {JSX} from "@solidjs/web";

type Props = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost';
    size?: 'icon' | 'sm' | 'md';
};

const variants = {
    primary: 'border-transparent bg-accent text-accent-ink type-body-strong',
    secondary: 'border-border-strong bg-raised text-foreground type-body-strong',
    ghost: 'border-transparent bg-transparent text-muted type-small',
};
const sizes = {icon: 'size-7', sm: 'h-7 px-3', md: 'min-h-9 px-4'};

export function Button(props: Props) {
    const rest = omit(props, 'variant', 'size', 'class');
    return (
        <button
            type="button"
            {...rest}
            class={[
                'focus-ring inline-flex items-center justify-center gap-1 rounded-md border',
                'disabled:cursor-not-allowed disabled:opacity-40',
                variants[props.variant ?? 'secondary'],
                sizes[props.size ?? 'md'],
                props.class,
            ]}
        />
    );
}
