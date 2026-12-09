import {For, Show} from "solid-js";
import {Icon, IconName} from "../design-system";
import {active, destination, nameOf} from "../store";

/** Where the active request is kept, or would be saved: its collection, its folder if any, and its name. */
export function Breadcrumb() {
    const steps = () => {
        const request = active();
        // a path is collection/file or collection/folder/file
        const to = destination(request);
        const places = request.path?.split('/').slice(0, -1) ?? (to ? [to.collection, to.folder].filter(Boolean) : []);
        return [...places, nameOf(request)];
    };

    return (
        <nav class="flex-none bg-pane px-3 pt-2" aria-label="Breadcrumb">
            <ol class="flex h-5 min-w-0 items-center gap-1 type-small text-faint">
                <For each={steps()} keyed={false}>
                    {(step, index) => {
                        const last = () => index === steps().length - 1;
                        return (
                            // a long name gives way before the places do
                            <li class={['flex items-center gap-1', last() ? 'min-w-0' : 'max-w-[160px] flex-none']} aria-current={last() ? 'page' : 'false'}>
                                <span class={['min-w-0 truncate', {'text-foreground': last()}]}>{step()}</span>
                                <Show when={!last()}>
                                    <Icon name={IconName.CaretRight} size="xs" class="text-faint"/>
                                </Show>
                            </li>
                        );
                    }}
                </For>
            </ol>
        </nav>
    );
}
