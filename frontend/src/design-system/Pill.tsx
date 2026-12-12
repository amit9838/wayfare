import type {JSX} from "@solidjs/web";

const variants = {
    accent: 'border-transparent bg-accent-wash text-accent',
    success: 'border-transparent bg-success/15 text-success',
    muted: 'border-transparent bg-selected text-muted',
    outline: 'border-border-strong text-muted',
};

/**
 * A small rounded label beside a name: "Active" on the environment in use, or
 * "sets post_id" on a request. `mono` is for a name a developer would copy.
 */
export function Pill(props: {variant?: keyof typeof variants; mono?: boolean; title?: string; children: JSX.Element}) {
    return (
        <span class={['inline-flex flex-none items-center gap-1 whitespace-nowrap rounded-full border px-2', props.mono ? 'type-code-sm' : 'type-small', variants[props.variant ?? 'muted']]} title={props.title}>
            {props.children}
        </span>
    );
}
