import {For} from "solid-js";

/**
 * Pick one of a few choices that are all on screen. Native radio buttons, so the
 * arrow keys move between them.
 */
export function Segmented<T extends string>(props: {
    /** Names the group; must be unique on the screen. */
    name: string;
    label: string;
    value: T;
    options: T[];
    onChange: (value: T) => void;
    disabled?: boolean;
    /** One bordered control, for two or three short choices in a toolbar. */
    grouped?: boolean;
}) {
    return (
        <div
            class={['flex gap-px', props.grouped ? 'h-7 rounded-md border border-border-strong p-px' : 'flex-wrap', {'opacity-40': props.disabled}]}
            role="radiogroup" aria-label={props.label}
        >
            <For each={props.options}>
                {(option) => (
                    <label
                        class={[
                            'flex cursor-pointer items-center border border-transparent px-2 type-small whitespace-nowrap text-muted has-disabled:cursor-not-allowed',
                            'hover:text-foreground has-checked:bg-selected has-checked:text-foreground has-focus-visible:border-accent',
                            props.grouped ? 'rounded-sm' : 'h-7 rounded-md has-checked:border-border-strong',
                        ]}
                    >
                        <input
                            type="radio"
                            class="sr-only"
                            name={props.name}
                            value={option}
                            checked={props.value === option}
                            disabled={props.disabled}
                            onChange={() => props.onChange(option)}
                        />
                        {option}
                    </label>
                )}
            </For>
        </div>
    );
}
