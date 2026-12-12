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
    /** The chosen one looks like a secondary button; the others are plain. 24px, not 28px. */
    solid?: boolean;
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
                            'hover:text-foreground',
                            props.grouped ? 'rounded-sm' : [props.solid ? 'h-6' : 'h-7', 'rounded-md'],
                            props.solid
                                ? 'hover:bg-selected has-checked:bg-selected has-checked:text-foreground has-focus-visible:border-accent'
                                : ['has-checked:bg-selected has-checked:text-foreground has-focus-visible:border-accent', {'has-checked:border-border-strong': !props.grouped}],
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
