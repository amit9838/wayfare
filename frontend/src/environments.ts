// The environments. Go keeps them on disk; this holds them for the screen.
import {createSignal} from "solid-js";
import {EnvironmentService} from "../bindings/wayfare";
import type {Environment} from "../bindings/wayfare/internal/environment";
import {changeSettings, settings} from "./settings";

const NEW_NAME = 'New environment';

const [environments, show] = createSignal<Environment[]>([]);
const [environmentError, setError] = createSignal('');
/** Counts the saves that have reached disk, for what Go works out from them. */
const [environmentChanges, setChanges] = createSignal(0);
export {environments, environmentError, environmentChanges};

/** The environment whose variables are filled in, if any. */
export const activeEnvironment = () => environments().find((e) => e.id === settings().environment);

/** The names that have a value just now. */
export const variableNames = () =>
    new Set((activeEnvironment()?.variables ?? []).filter((v) => !v.off && v.key.trim()).map((v) => v.key.trim()));

const failed = (what: string) => (error: unknown) => setError(`${what} ${error instanceof Error ? error.message : error}`);

export async function loadEnvironments() {
    try {
        const listing = await EnvironmentService.List();
        show(listing.environments ?? []);
        const problems = listing.problems ?? [];
        setError(problems.length ? `Could not read ${problems.join('; ')}` : '');
    } catch (error) {
        failed('Environments could not be loaded.')(error);
    }
}

// One save at a time, so that an earlier one cannot land after a later one.
let saving: Promise<unknown> = Promise.resolve();

/** Shows a change at once, and writes it. */
export function saveEnvironment(next: Environment) {
    show((list) => list.map((e) => (e.id === next.id ? next : e)));
    saving = saving.then(() => EnvironmentService.Save(next)).then(
        () => {
            setError('');
            setChanges((n) => n + 1);
        },
        // what is on screen was not kept, so show what is on disk
        (error) => loadEnvironments().then(() => failed('Could not save.')(error)),
    );
}

/** Makes an environment, under a name that is free, and returns its ID. */
export async function createEnvironment() {
    const taken = new Set(environments().map((e) => e.name.toLowerCase()));
    let name = NEW_NAME;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${NEW_NAME} ${n}`;
    try {
        const made = await EnvironmentService.Create(name);
        // the first one is put to use at once
        if (!activeEnvironment()) changeSettings({environment: made.id});
        await loadEnvironments();
        return made.id;
    } catch (error) {
        failed('Could not create an environment.')(error);
        return undefined;
    }
}

export async function deleteEnvironment(id: string) {
    try {
        await saving;
        await EnvironmentService.Delete(id);
        if (settings().environment === id) changeSettings({environment: ''});
        await loadEnvironments();
        setChanges((n) => n + 1);
    } catch (error) {
        failed('Could not delete.')(error);
    }
}

/** Asks for a file and adds what is in it. Nothing is returned if none was chosen, or it failed. */
export async function importEnvironment() {
    try {
        const done = await EnvironmentService.Import();
        if (!done.name) return undefined;
        await loadEnvironments();
        return done;
    } catch (error) {
        failed('Import failed.')(error);
        return undefined;
    }
}

export async function exportEnvironment(id: string) {
    try {
        await saving; // so that the file has what is on screen
        const done = await EnvironmentService.Export(id);
        return done.name ? done : undefined;
    } catch (error) {
        failed('Export failed.')(error);
        return undefined;
    }
}
