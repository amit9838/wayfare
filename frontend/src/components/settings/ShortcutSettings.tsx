import {For} from "solid-js";
import {isMac, shortcut} from "../../lib/platform";

// Every keyboard shortcut of the app. Add each new one here.
const groups: {title: string; items: {what: string; keys: string[]}[]}[] = [
    {title: 'General', items: [
        {what: 'Send the request', keys: [shortcut('Enter')]},
        {what: 'Send, from the URL bar', keys: ['Enter']},
        {what: 'Save the request', keys: [shortcut('S')]},
        {what: 'Search and commands', keys: [shortcut('K')]},
        {what: 'Move through commands and run one', keys: ['↑', '↓', 'Enter']},
        {what: 'Look in one group of commands', keys: ['/', 'Tab']},
        {what: 'Open settings', keys: [shortcut(',')]},
        {what: 'Close a dialog or menu', keys: ['Esc']},
    ]},
    {title: 'Request tabs', items: [
        {what: 'New tab', keys: [shortcut('T')]},
        {what: 'Close the current tab', keys: [shortcut('W')]},
        {what: 'Move between tabs', keys: ['←', '→', 'Home', 'End']},
        {what: 'Rename the request', keys: ['F2']},
    ]},
    {title: 'Runner', items: [
        {what: 'Start the run; stop it while it goes', keys: [shortcut('Enter')]},
        {what: 'Run the failed requests again, after a run', keys: [shortcut('Enter')]},
        {what: 'Move a request up or down, on its checkbox', keys: isMac ? ['⌥', '↑', '↓'] : ['Alt', '↑', '↓']},
        {what: 'Cancel a drag', keys: ['Esc']},
        {what: 'Close the runner tab', keys: [shortcut('W')]},
    ]},
    {title: 'Sidebar', items: [
        {what: 'Rename a request or folder', keys: ['F2']},
        {what: 'Move a request', keys: ['M']},
        // a Mac's delete key is Backspace
        {what: 'Delete a request or folder', keys: isMac ? ['⌫'] : ['Delete', 'Backspace']},
        {what: 'Delete a history entry', keys: isMac ? ['⌫'] : ['Delete', 'Backspace']},
    ]},
];

export function ShortcutSettings() {
    return (
        <div class="flex flex-col gap-4">
            <For each={groups}>
                {(group) => (
                    <section>
                        <h3 class="pb-1 type-label text-muted">{group.title}</h3>
                        <dl>
                            <For each={group.items}>
                                {(item) => (
                                    <div class="flex min-h-[30px] items-center justify-between gap-4 border-b border-border">
                                        <dt>{item.what}</dt>
                                        <dd class="flex flex-none gap-1">
                                            <For each={item.keys}>
                                                {(key) => <kbd class="rounded-sm border border-border-strong px-[5px] type-code-sm leading-4 text-muted">{key}</kbd>}
                                            </For>
                                        </dd>
                                    </div>
                                )}
                            </For>
                        </dl>
                    </section>
                )}
            </For>
        </div>
    );
}
