import {omit} from "solid-js";
import type {JSX} from "@solidjs/web";

type Props = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost';
    size?: 'icon' | 'md' | 'lg';
};

const variants = {
    primary: 'border-transparent bg-accent text-accent-ink',
    secondary: 'border-border-strong bg-raised text-foreground',
    ghost: 'border-transparent bg-transparent text-muted',
};
const sizes = {icon: 'size-7', md: 'min-h-9 px-4', lg: 'h-[42px] min-w-[76px] px-4'};

export function Button(props: Props) {
    const rest = omit(props, 'variant', 'size', 'class');
    return (
        <button
            type="button"
            {...rest}
            class={[
                'focus-ring inline-flex items-center justify-center gap-1 rounded-md border type-body-strong',
                'disabled:cursor-not-allowed disabled:opacity-40',
                variants[props.variant ?? 'secondary'],
                sizes[props.size ?? 'md'],
                props.class,
            ]}
        />
    );
}
