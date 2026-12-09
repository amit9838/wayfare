import type {JSX} from "@solidjs/web";

const tones = {
    accent: 'bg-accent-wash text-accent',
    success: 'bg-success/15 text-success',
    muted: 'bg-selected text-muted',
};

/**
 * A small rounded label beside a name: "Active" on the environment in use, or
 * "sets post_id" on a request. `mono` is for a name a developer would copy.
 */
export function Pill(props: {tone?: keyof typeof tones; mono?: boolean; title?: string; children: JSX.Element}) {
    return (
        <span class={['inline-flex flex-none items-center whitespace-nowrap rounded-full px-2', props.mono ? 'type-code-sm' : 'type-small', tones[props.tone ?? 'muted']]} title={props.title}>
            {props.children}
        </span>
    );
}
