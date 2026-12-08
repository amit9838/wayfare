// What has been sent from the collection that is showing. Go keeps it on disk.
import {createEffect, createRoot, createSignal} from "solid-js";
import {HistoryService} from "../bindings/wayfare";
import type {Entry} from "../bindings/wayfare/internal/history";
import {currentCollection} from "./collections";

const [entries, show] = createSignal<Entry[]>([]);
const [historyError, setError] = createSignal('');
/** Counts the times what is on disk has changed. */
const [changes, setChanges] = createSignal(0);
export {entries, historyError};

export const historyChanged = () => setChanges((n) => n + 1);

const failed = (what: string) => (error: unknown) => setError(`${what} ${error instanceof Error ? error.message : error}`);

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
            },
            (error) => {
                if (stale) return;
                show([]);
                failed('History could not be loaded.')(error);
            },
        );
        return () => { stale = true; };
    },
));

export function record(collection: string, entry: Omit<Entry, 'id' | 'bodyLeftOut'>) {
    if (!collection) return;
    void HistoryService.Add(collection, {...entry, id: 0, bodyLeftOut: false})
        .then(historyChanged, failed('Could not record the request.'));
}

export function deleteEntry(id: number) {
    void HistoryService.Delete(currentCollection(), id).then(historyChanged, failed('Could not delete.'));
}

/** Throws if it cannot, for the dialog that asks to say so. */
export async function clearHistory(collection: string) {
    await HistoryService.Clear(collection);
    historyChanged();
}
