import {omit} from "solid-js";
import type {JSX} from "@solidjs/web";
import {Icon, type IconName} from "./Icon";

type Props = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    icon: IconName;
    /** What it does, said by a screen reader: "Remove header". The tooltip too, unless `title` is given. */
    label: string;
    /**
     * hover: hidden until its row (the nearest `group`) is under the pointer or
     * has the focus, or the button itself has it. always: always there, as on
     * the selected tab.
     */
    reveal?: 'hover' | 'always';
};

/** A small icon button that acts on its row: remove a header, close a tab, open a folder's menu. */
export function RowAction(props: Props) {
    const rest = omit(props, 'icon', 'label', 'reveal', 'title', 'class');
    return (
        <button
            type="button"
            {...rest}
            aria-label={props.label}
            title={props.title ?? props.label}
            class={[
                'focus-ring flex size-5 flex-none items-center justify-center rounded-sm text-faint hover:bg-selected hover:text-foreground',
                {'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 focus-visible:opacity-100': (props.reveal ?? 'hover') === 'hover'},
                props.class,
            ]}
        >
            <Icon name={props.icon} size="sm"/>
        </button>
    );
}
