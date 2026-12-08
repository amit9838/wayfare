// Which dialog is open: a question about a request, or Settings.
import {createSignal} from "solid-js";

export type RequestQuestion =
    /** Name a tab that has never been saved, and maybe close it afterwards. */
    | {kind: 'save'; id: number; name: string; thenClose?: boolean}
    /** Rename a saved request, by its path, or a tab that has none. */
    | {kind: 'rename'; id?: number; path?: string; name: string}
    | {kind: 'delete'; path: string; name: string}
    | {kind: 'move'; path: string; name: string; collection: string; folder: string}
    | {kind: 'newCollection'}
    | {kind: 'renameCollection'; name: string}
    | {kind: 'deleteCollection'; name: string}
    | {kind: 'clearHistory'; collection: string}
    /** Nothing to decide: what an export or an import did. */
    | {kind: 'notice'; title: string; message: string; notes: string[]}
    | {kind: 'newFolder'; collection: string}
    /** A folder, by its path (collection/folder) and its name. */
    | {kind: 'renameFolder'; path: string; name: string}
    | {kind: 'deleteFolder'; path: string; name: string}
    /**
     * Close tabs that hold unsaved work; `keep` is the tab that Close Other Tabs
     * leaves, and `switchTo` the collection being switched to, which closes all.
     */
    | {kind: 'close'; ids: number[]; name: string; keep?: number; switchTo?: string};

const [dialog, setDialog] = createSignal<RequestQuestion | null>(null);
export {dialog};

export const openDialog = (next: RequestQuestion) => setDialog(next);
export const closeDialog = () => setDialog(null);

/** A setting that Settings can be opened at; also the id of its row there. */
export enum SettingId {
    Theme = 'setting-theme',
    Animations = 'setting-animations',
    FollowRedirects = 'setting-follow-redirects',
    ReuseConnections = 'setting-reuse-connections',
    Retries = 'setting-retries',
    Cookies = 'setting-cookies',
    Timeout = 'setting-timeout',
    VerifyTls = 'setting-verify-tls',
}

// null while Settings is closed
const [settingsDialog, setSettingsDialog] = createSignal<{setting?: SettingId} | null>(null);
export {settingsDialog};

/** Opens Settings, pointing at one setting if given. */
export const openSettings = (setting?: SettingId) => setSettingsDialog({setting});
export const closeSettings = () => setSettingsDialog(null);

const [environmentsOpen, setEnvironmentsOpen] = createSignal(false);
export {environmentsOpen};

export const openEnvironments = () => setEnvironmentsOpen(true);
export const closeEnvironments = () => setEnvironmentsOpen(false);
