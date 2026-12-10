// Every keyboard shortcut of the app, as Settings lists them. Those that work anywhere in the
// window run from here; the rest belong to a component (a sidebar row, the tab list, the
// command palette) and are only listed. Add each new shortcut here.
import {openSettings} from "./dialogs";
import {isMac, shortcut} from "./lib/platform";
import {failedPaths} from "./runResults";
import {closeRunner, Phase, shownRunner, startRun, stopRun} from "./runner";
import {active, askClose, openNew, save, send} from "./store";

/** Where a shortcut is listed in Settings. */
export enum ShortcutGroup {
    General = 'General',
    Tabs = 'Request tabs',
    Runner = 'Runner',
    Sidebar = 'Sidebar',
}

type Listed = {group: ShortcutGroup; what: string; keys: string[]};

/** A shortcut that works anywhere in the window: a key pressed with ⌘ on a Mac, or Ctrl elsewhere. */
type Bound = Listed & {
    /** KeyboardEvent.key, in lower case. */
    key: string;
    /** Only with the platform's own modifier and no Shift or Alt: a Mac keeps Ctrl with these for editing text. */
    exact?: boolean;
    run: (e: KeyboardEvent) => void;
};

const dialogOpen = () => document.querySelector('dialog[open]') !== null;

// a Mac's delete key is Backspace
const DELETE_KEYS = isMac ? ['⌫'] : ['Delete', 'Backspace'];

export const SHORTCUTS: (Listed | Bound)[] = [
    {
        group: ShortcutGroup.General, what: 'Send the request', keys: [shortcut('Enter')], key: 'enter',
        run: (e) => {
            // a dialog's own Enter goes to the dialog
            if (dialogOpen()) return;
            // ours alone: the body editor would add a line, and a focused button would be pressed
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat) return;
            // in a runner tab: start a run, or stop the one going on
            const runner = shownRunner();
            if (!runner) send();
            else if (runner.phase === Phase.Running) stopRun(runner.id);
            // on the results, the primary button: the failed ones again, if any
            else if (runner.phase === Phase.Done && failedPaths(runner).length) void startRun(runner.id, failedPaths(runner));
            else void startRun(runner.id);
        },
    },
    {group: ShortcutGroup.General, what: 'Send, from the URL bar', keys: ['Enter']},
    {
        group: ShortcutGroup.General, what: 'Save the request', keys: [shortcut('S')], key: 's',
        run: (e) => {
            e.preventDefault();
            // not while a dialog is asking something already
            if (!dialogOpen() && !shownRunner()) void save();
        },
    },
    {group: ShortcutGroup.General, what: 'Search and commands', keys: [shortcut('K')]},
    {group: ShortcutGroup.General, what: 'Move through commands and run one', keys: ['↑', '↓', 'Enter']},
    {group: ShortcutGroup.General, what: 'Look in one group of commands', keys: ['/', 'Tab']},
    {
        group: ShortcutGroup.General, what: 'Open settings', keys: [shortcut(',')], key: ',',
        run: (e) => {
            e.preventDefault();
            openSettings();
        },
    },
    {group: ShortcutGroup.General, what: 'Close a dialog or menu', keys: ['Esc']},

    {
        group: ShortcutGroup.Tabs, what: 'New tab', keys: [shortcut('T')], key: 't', exact: true,
        run: (e) => {
            e.preventDefault();
            if (!e.repeat && !dialogOpen()) openNew();
        },
    },
    {
        group: ShortcutGroup.Tabs, what: 'Close the current tab', keys: [shortcut('W')], key: 'w', exact: true,
        run: (e) => {
            e.preventDefault();
            if (e.repeat || dialogOpen()) return;
            const runner = shownRunner();
            if (runner) closeRunner(runner.id);
            else askClose(active().id);
        },
    },
    {group: ShortcutGroup.Tabs, what: 'Move between tabs', keys: ['←', '→', 'Home', 'End']},
    {group: ShortcutGroup.Tabs, what: 'Rename the request', keys: ['F2']},

    {group: ShortcutGroup.Runner, what: 'Start the run; stop it while it goes', keys: [shortcut('Enter')]},
    {group: ShortcutGroup.Runner, what: 'Run the failed requests again, after a run', keys: [shortcut('Enter')]},
    {group: ShortcutGroup.Runner, what: 'Move a request up or down, on its checkbox', keys: isMac ? ['⌥', '↑', '↓'] : ['Alt', '↑', '↓']},
    {group: ShortcutGroup.Runner, what: 'Cancel a drag', keys: ['Esc']},
    {group: ShortcutGroup.Runner, what: 'Close the runner tab', keys: [shortcut('W')]},

    {group: ShortcutGroup.Sidebar, what: 'Rename a request or folder', keys: ['F2']},
    {group: ShortcutGroup.Sidebar, what: 'Move a request', keys: ['M']},
    {group: ShortcutGroup.Sidebar, what: 'Delete a request or folder', keys: DELETE_KEYS},
    {group: ShortcutGroup.Sidebar, what: 'Delete a history entry', keys: DELETE_KEYS},
];

const bound = SHORTCUTS.filter((s): s is Bound => 'run' in s);

function onKey(e: KeyboardEvent) {
    if (!e.metaKey && !e.ctrlKey) return;
    const own = (isMac ? e.metaKey : e.ctrlKey) && !e.shiftKey && !e.altKey;
    const key = e.key.toLowerCase();
    bound.find((s) => s.key === key && (own || !s.exact))?.run(e);
}

/** Run the window-wide shortcuts; returns what stops them. */
export function listenForShortcuts() {
    // before whatever has the focus gets the key
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
}
