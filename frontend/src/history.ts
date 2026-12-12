// What has been sent from the collection that is showing. Go keeps it on disk.
import {createEffect, createRoot, createSignal} from "solid-js";
import {HistoryService} from "../bindings/wayfare/internal/services/history";
import type {Entry} from "../bindings/wayfare/internal/store/history";
import {currentCollection} from "./collections";
import {errorText} from "./lib/errors";

const [entries, show] = createSignal<Entry[]>([]);
const [historyError, setError] = createSignal('');
/** The collection whose history is on screen, or null before any has come back. */
const [shownFor, setShownFor] = createSignal<string | null>(null);
/** Counts the times what is on disk has changed. */
const [changes, setChanges] = createSignal(0);
export {entries, historyError};

/** Whether the showing collection's history is still on its way. A refresh of the same one keeps it on screen. */
export const historyLoading = () => shownFor() !== currentCollection();

export const historyChanged = () => setChanges((n) => n + 1);

// shown under the list, as historyError; dialogs.ts's failed opens a notice instead
const showError = (what: string) => (error: unknown) => setError(`${what} ${errorText(error)}`);

createRoot(() => createEffect(
    () => [currentCollection(), changes()] as const,
    ([collection]) => {
        let stale = false;
        const asked = collection ? HistoryService.List(collection) : Promise.resolve([]);
        void asked.then(
            (found) => {
                if (stale) return;
                show(found ?? []);
                setError('');
                setShownFor(collection);
            },
            (error) => {
                if (stale) return;
                show([]);
                showError('History could not be loaded.')(error);
                setShownFor(collection);
            },
        );
        return () => { stale = true; };
    },
));

export function record(collection: string, entry: Omit<Entry, 'id' | 'bodyLeftOut'>) {
    if (!collection) return;
    void HistoryService.Add(collection, {...entry, id: 0, bodyLeftOut: false})
        .then(historyChanged, showError('Could not record the request.'));
}

export function deleteEntry(id: number) {
    void HistoryService.Delete(currentCollection(), id).then(historyChanged, showError('Could not delete.'));
}

/** Throws if it cannot, for the dialog that asks to say so. */
export async function clearHistory(collection: string) {
    await HistoryService.Clear(collection);
    historyChanged();
}
