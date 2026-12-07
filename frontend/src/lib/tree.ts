import type {Collections, Saved} from "../../bindings/wayfare/internal/storage";

export type Folder = {name: string; requests: Saved[]};

const matches = (saved: Saved, query: string) =>
    `${saved.request.method} ${saved.request.name} ${saved.request.url}`.toLowerCase().includes(query);

/**
 * The sidebar's folders, then the requests in none. A query keeps what matches
 * it; a matching folder keeps everything inside it.
 */
export function toTree(collections: Collections, query: string): {folders: Folder[]; loose: Saved[]} {
    const requests = collections.requests ?? [];
    const folders = (collections.folders ?? []).flatMap((name): Folder[] => {
        const inside = requests.filter((r) => r.folder === name);
        if (!query || name.toLowerCase().includes(query)) return [{name, requests: inside}];
        const found = inside.filter((r) => matches(r, query));
        return found.length ? [{name, requests: found}] : [];
    });
    return {folders, loose: requests.filter((r) => !r.folder && (!query || matches(r, query)))};
}
