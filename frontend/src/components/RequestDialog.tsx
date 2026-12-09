import {createSignal, For, Match, onSettled, Show, Switch, untrack} from "solid-js";
import {currentCollection, library} from "../collections";
import {Button, Field, Input, Modal} from "../design-system";
import {closeDialog, dialog, type RequestQuestion} from "../dialogs";
import {clearHistory} from "../history";
import {clearRuns} from "../runner";
import {close, closeOthers, createCollection, createFolder, move, remove, removeCollection, removeFolder, rename, renameCollection, renameFolder, saveAndClose, saveNew, showCollection, switchCollection, destination, state} from "../store";
import {createFolderChoice, FolderPicker} from "./FolderPicker";

const titles: Record<Exclude<RequestQuestion['kind'], 'notice'>, string> = {
    save: 'Save request',
    rename: 'Rename request',
    move: 'Move request',
    delete: 'Delete request',
    close: 'Unsaved changes',
    newCollection: 'New collection',
    renameCollection: 'Rename collection',
    deleteCollection: 'Delete collection',
    newFolder: 'New folder',
    renameFolder: 'Rename folder',
    deleteFolder: 'Delete folder',
    clearHistory: 'Clear history',
    clearRuns: 'Clear test history',
};

type Question<K extends RequestQuestion['kind']> = Extract<RequestQuestion, {kind: K}>;

/** Focus something once the dialog has closed and given the focus back. */
const focusAfter = (selector: string) => requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(selector)?.focus();
});
const ACTIVE_TAB = '[aria-label="Open requests"] [aria-selected="true"]';

function NameForm(props: {question: Question<'save'> | Question<'rename'>}) {
    let input!: HTMLInputElement;
    // The form is built anew each time it opens, so these are read once.
    const [name, setName] = createSignal(untrack(() => props.question.name));
    const folder = createFolderChoice(untrack(() => {
        const question = props.question;
        const request = question.kind === 'save' ? state.open.find((r) => r.id === question.id) : undefined;
        return request && destination(request)?.folder;
    }));
    const [error, setError] = createSignal('');
    const [busy, setBusy] = createSignal(false);
    const saving = () => props.question.kind === 'save';
    const missing = () => !name().trim() || (saving() && folder.missing());

    // For a dialog that was open already, asking something else.
    onSettled(() => input.select());

    const submit = async (e: SubmitEvent) => {
        e.preventDefault();
        const question = props.question;
        if (busy() || missing()) return;
        setBusy(true);
        try {
            if (question.kind === 'save') {
                await saveNew(question.id, name().trim(), folder.folder());
                closeDialog();
                if (question.thenClose) {
                    close(question.id);
                    focusAfter(ACTIVE_TAB);
                }
            } else {
                const path = await rename(question, name().trim());
                closeDialog();
                // Renaming a sidebar row rebuilds it under its new path, which drops the focus.
                if (question.id === undefined && path) focusAfter(`aside [data-target="${CSS.escape(path)}"]`);
            }
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure));
            setBusy(false);
        }
    };

    return (
        <form class="flex flex-col gap-3" onSubmit={submit}>
            <Field label="Name">
                <Input ref={input} data-autofocus value={name()} onInput={(e) => setName(e.currentTarget.value)}/>
            </Field>
            <Show when={saving()}>
                <FolderPicker value={folder} collection={currentCollection()}/>
            </Show>
            <Show when={error()}>
                <p class="type-small break-words text-danger select-text" role="alert">{error()}</p>
            </Show>
            <div class="flex justify-end gap-2">
                <Button onClick={closeDialog}>Cancel</Button>
                <Button type="submit" variant="primary" disabled={busy() || missing()}>{saving() ? 'Save' : 'Rename'}</Button>
            </div>
        </form>
    );
}

function MoveForm(props: {question: Question<'move'>}) {
    const folder = createFolderChoice(untrack(() => props.question.folder));
    const [error, setError] = createSignal('');
    const [busy, setBusy] = createSignal(false);
    // nowhere new to go yet
    const missing = () => folder.missing() || (!folder.isNew() && folder.folder() === props.question.folder);

    const submit = async (e: SubmitEvent) => {
        e.preventDefault();
        if (busy() || missing()) return;
        setBusy(true);
        try {
            const path = await move(props.question.path, folder.folder());
            closeDialog();
            // the row is rebuilt in its new place
            focusAfter(`aside [data-target="${CSS.escape(path)}"]`);
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure));
            setBusy(false);
        }
    };

    return (
        <form class="flex flex-col gap-3" onSubmit={submit}>
            <p class="break-words">Move “{props.question.name}” to:</p>
            <FolderPicker value={folder} collection={props.question.collection}/>
            <Show when={error()}>
                <p class="type-small break-words text-danger select-text" role="alert">{error()}</p>
            </Show>
            <div class="flex justify-end gap-2">
                <Button onClick={closeDialog}>Cancel</Button>
                <Button type="submit" variant="primary" disabled={busy() || missing()}>Move</Button>
            </div>
        </form>
    );
}

/** Asks before something is deleted for good. */
function ConfirmDelete(props: {message: string; action?: string; run: () => Promise<void>}) {
    const [error, setError] = createSignal('');
    const [busy, setBusy] = createSignal(false);

    const confirm = async () => {
        setBusy(true);
        try {
            await props.run();
            closeDialog();
            focusAfter(ACTIVE_TAB);
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure));
            setBusy(false);
        }
    };

    return (
        <div class="flex flex-col gap-3">
            <p class="break-words">{props.message}</p>
            <Show when={error()}>
                <p class="type-small break-words text-danger select-text" role="alert">{error()}</p>
            </Show>
            <div class="flex justify-end gap-2">
                <Button onClick={closeDialog}>Cancel</Button>
                <Button variant="danger" disabled={busy()} onClick={confirm}>{props.action ?? 'Delete'}</Button>
            </div>
        </div>
    );
}

function deleteFolderMessage(path: string, name: string) {
    const count = library().requests?.filter((r) => r.path.startsWith(`${path}/`)).length ?? 0;
    const inside = count === 0 ? '' : count === 1 ? ' and the request in it' : ` and the ${count} requests in it`;
    return `Delete the folder “${name}”${inside}? Request files are removed for good; any other files in the folder are kept.`;
}

function deleteCollectionMessage(name: string) {
    const count = library().requests?.filter((r) => r.collection === name).length ?? 0;
    const inside = count === 0 ? '' : count === 1 ? ' and the request in it' : ` and the ${count} requests in it`;
    return `Delete the collection “${name}”${inside}? Request files are removed for good; any other files in it are kept.`;
}

/** Asks for one name: of a new collection or folder, or the new one of either. */
function TextForm(props: {label: string; initial?: string; action: string; run: (name: string) => Promise<void>}) {
    const [name, setName] = createSignal(untrack(() => props.initial ?? ''));
    const [error, setError] = createSignal('');
    const [busy, setBusy] = createSignal(false);
    const missing = () => !name().trim() || name().trim() === props.initial;

    const submit = async (e: SubmitEvent) => {
        e.preventDefault();
        if (busy() || missing()) return;
        setBusy(true);
        try {
            await props.run(name().trim());
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure));
            setBusy(false);
        }
    };

    return (
        <form class="flex flex-col gap-3" onSubmit={submit}>
            <Field label={props.label}>
                <Input data-autofocus value={name()} onInput={(e) => setName(e.currentTarget.value)}/>
            </Field>
            <Show when={error()}>
                <p class="type-small break-words text-danger select-text" role="alert">{error()}</p>
            </Show>
            <div class="flex justify-end gap-2">
                <Button onClick={closeDialog}>Cancel</Button>
                <Button type="submit" variant="primary" disabled={busy() || missing()}>{props.action}</Button>
            </div>
        </form>
    );
}

function Notice(props: {question: Question<'notice'>}) {
    return (
        <div class="flex flex-col gap-3">
            <p class="break-words select-text">{props.question.message}</p>
            <Show when={props.question.notes.length}>
                <ul class="flex list-disc flex-col gap-1 pl-4 type-small break-words text-warning select-text">
                    <For each={props.question.notes}>{(note) => <li>{note}</li>}</For>
                </ul>
            </Show>
            <div class="flex justify-end">
                <Button variant="primary" data-autofocus onClick={closeDialog}>OK</Button>
            </div>
        </div>
    );
}

function CloseQuestion(props: {question: Question<'close'>}) {
    const one = () => props.question.ids.length === 1;

    const discard = () => {
        const {ids, keep, switchTo} = props.question;
        closeDialog();
        if (switchTo !== undefined) showCollection(switchTo);
        else if (keep === undefined) close(ids[0]);
        else closeOthers(keep);
        focusAfter(ACTIVE_TAB);
    };

    return (
        <div class="flex flex-col gap-3">
            <p class="break-words">
                <Show when={one()} fallback={`${props.question.ids.length} tabs have unsaved changes. Closing them loses the changes.`}>
                    “{props.question.name}” has unsaved changes. Closing it loses them.
                </Show>
                <Show when={props.question.switchTo}>{(name) => ` Switching to “${name()}” closes every tab.`}</Show>
            </p>
            <div class="flex justify-end gap-2">
                <Button variant="danger" class="mr-auto" onClick={discard}>Discard changes</Button>
                <Button onClick={closeDialog}>Cancel</Button>
                {/* several tabs, or those asked about by Close Other Tabs or a switch, are saved one by one by hand */}
                <Show when={props.question.keep === undefined && props.question.switchTo === undefined}>
                    <Button variant="primary" onClick={() => saveAndClose(props.question.ids[0])}>Save</Button>
                </Show>
            </div>
        </div>
    );
}

/** Whatever the app needs to ask about a request. One dialog, so that one question can lead to the next. */
export function RequestDialog() {
    // each narrows the question for its own part
    const naming = () => { const q = dialog(); return q?.kind === 'save' || q?.kind === 'rename' ? q : undefined; };
    const moving = () => { const q = dialog(); return q?.kind === 'move' ? q : undefined; };
    const deleting = () => { const q = dialog(); return q?.kind === 'delete' ? q : undefined; };
    const newCollection = () => dialog()?.kind === 'newCollection';
    const newFolder = () => { const q = dialog(); return q?.kind === 'newFolder' ? q : undefined; };
    const renamingFolder = () => { const q = dialog(); return q?.kind === 'renameFolder' ? q : undefined; };
    const deletingFolder = () => { const q = dialog(); return q?.kind === 'deleteFolder' ? q : undefined; };
    const renamingCollection = () => { const q = dialog(); return q?.kind === 'renameCollection' ? q : undefined; };
    const deletingCollection = () => { const q = dialog(); return q?.kind === 'deleteCollection' ? q : undefined; };
    const clearing = () => { const q = dialog(); return q?.kind === 'clearHistory' ? q : undefined; };
    const clearingRuns = () => { const q = dialog(); return q?.kind === 'clearRuns' ? q : undefined; };
    const notice = () => { const q = dialog(); return q?.kind === 'notice' ? q : undefined; };
    const title = () => { const q = dialog(); return q?.kind === 'notice' ? q.title : titles[q?.kind ?? 'save']; };
    const closing = () => { const q = dialog(); return q?.kind === 'close' ? q : undefined; };

    return (
        <Modal title={title()} open={dialog() !== null} onClose={closeDialog}>
            <Switch>
                <Match when={naming()}>{(question) => <NameForm question={question()}/>}</Match>
                <Match when={moving()}>{(question) => <MoveForm question={question()}/>}</Match>
                <Match when={deleting()}>
                    {(question) => <ConfirmDelete message={`Delete “${question().name}”? Its file is removed for good.`} run={() => remove(question().path)}/>}
                </Match>
                <Match when={newCollection()}>
                    <TextForm label="Collection name" action="Create" run={async (name) => {
                        const made = await createCollection(name);
                        closeDialog();
                        switchCollection(made); // which may ask about unsaved tabs
                    }}/>
                </Match>
                <Match when={newFolder()}>
                    {(question) => (
                        <TextForm label={`Folder name, in ${question().collection}`} action="Create" run={async (name) => {
                            await createFolder(question().collection, name);
                            closeDialog();
                        }}/>
                    )}
                </Match>
                <Match when={renamingFolder()}>
                    {(question) => (
                        <TextForm label="Folder name" initial={question().name} action="Rename" run={async (name) => {
                            const next = await renameFolder(question().path, name);
                            closeDialog();
                            focusAfter(`aside summary[data-target="${CSS.escape(next)}"]`);
                        }}/>
                    )}
                </Match>
                <Match when={deletingFolder()}>
                    {(question) => <ConfirmDelete message={deleteFolderMessage(question().path, question().name)} run={() => removeFolder(question().path)}/>}
                </Match>
                <Match when={renamingCollection()}>
                    {(question) => (
                        <TextForm label="Collection name" initial={question().name} action="Rename" run={async (name) => {
                            await renameCollection(question().name, name);
                            closeDialog();
                        }}/>
                    )}
                </Match>
                <Match when={deletingCollection()}>
                    {(question) => <ConfirmDelete message={deleteCollectionMessage(question().name)} run={() => removeCollection(question().name)}/>}
                </Match>
                <Match when={clearing()}>
                    {(question) => (
                        <ConfirmDelete
                            message={`Clear the history of “${question().collection}”? Saved requests are kept.`}
                            action="Yes, Clear"
                            run={() => clearHistory(question().collection)}
                        />
                    )}
                </Match>
                <Match when={clearingRuns()}>
                    {(question) => (
                        <ConfirmDelete
                            message={`Clear the test history of “${question().collection}”? This action cannot be undone.`}
                            action="Yes, Clear"
                            run={() => clearRuns(question().collection)}
                        />
                    )}
                </Match>
                <Match when={notice()}>{(question) => <Notice question={question()}/>}</Match>
                <Match when={closing()}>{(question) => <CloseQuestion question={question()}/>}</Match>
            </Switch>
        </Modal>
    );
}
