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
}) {
    return (
        <div class="flex flex-wrap gap-px" role="radiogroup" aria-label={props.label}>
            <For each={props.options}>
                {(option) => (
                    <label class="flex h-7 cursor-pointer items-center rounded-md border border-transparent px-2 type-small whitespace-nowrap text-muted hover:text-foreground has-checked:border-border-strong has-checked:bg-selected has-checked:text-foreground has-focus-visible:border-accent">
                        <input
                            type="radio"
                            class="sr-only"
                            name={props.name}
                            value={option}
                            checked={props.value === option}
                            onChange={() => props.onChange(option)}
                        />
                        {option}
                    </label>
                )}
            </For>
        </div>
    );
}
