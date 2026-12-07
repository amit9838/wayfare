// The saved requests. Go keeps them on disk; this holds the last listing.
import {createSignal} from "solid-js";
import {CollectionService} from "../bindings/wayfare";
import type {Collections} from "../bindings/wayfare/internal/storage";

const [collections, show] = createSignal<Collections>({dir: '', folders: [], requests: [], problems: []});
const [collectionsError, setError] = createSignal('');
export {collections, collectionsError};

export async function loadCollections() {
    try {
        show(await CollectionService.List());
        setError('');
    } catch (error) {
        setError(`Saved requests could not be loaded. ${error instanceof Error ? error.message : error}`);
    }
}
