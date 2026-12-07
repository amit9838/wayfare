// What the app is asking about a request, if anything.
import {createSignal} from "solid-js";

export type RequestQuestion =
    /** Name a tab that has never been saved, and maybe close it afterwards. */
    | {kind: 'save'; id: number; name: string; thenClose?: boolean}
    /** Rename a saved request, by its path, or a tab that has none. */
    | {kind: 'rename'; id?: number; path?: string; name: string}
    | {kind: 'delete'; path: string; name: string}
    | {kind: 'move'; path: string; name: string; folder: string}
    | {kind: 'renameFolder'; folder: string}
    | {kind: 'deleteFolder'; folder: string}
    /** Close tabs that hold unsaved work; `keep` is the tab that Close Other Tabs leaves. */
    | {kind: 'close'; ids: number[]; name: string; keep?: number};

const [dialog, setDialog] = createSignal<RequestQuestion | null>(null);
export {dialog};

export const openDialog = (next: RequestQuestion) => setDialog(next);
export const closeDialog = () => setDialog(null);
