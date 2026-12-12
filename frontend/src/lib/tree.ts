import type {Library, Saved} from "../../bindings/wayfare/internal/store/storage";

export type Folder = {name: string; path: string; requests: Saved[]};

const matches = (saved: Saved, query: string) =>
    `${saved.request.method} ${saved.request.name} ${saved.request.url}`.toLowerCase().includes(query);

/**
 * A collection's folders, then the requests in none. A query keeps what matches
 * it; a matching folder keeps everything inside it.
 */
export function toTree(library: Library, collection: string, query: string): {folders: Folder[]; loose: Saved[]} {
    const requests = (library.requests ?? []).filter((r) => r.collection === collection);
    const names = library.collections?.find((c) => c.name === collection)?.folders ?? [];
    const folders = names.flatMap((name): Folder[] => {
        const path = `${collection}/${name}`;
        const inside = requests.filter((r) => r.folder === name);
        if (!query || name.toLowerCase().includes(query)) return [{name, path, requests: inside}];
        const found = inside.filter((r) => matches(r, query));
        return found.length ? [{name, path, requests: found}] : [];
    });
    return {folders, loose: requests.filter((r) => !r.folder && (!query || matches(r, query)))};
}
