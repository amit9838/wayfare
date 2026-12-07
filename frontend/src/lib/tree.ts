import type {Folder, SavedRequest} from "../sample";

export type Node = Folder | SavedRequest;

export const isFolder = (node: Node): node is Folder => 'items' in node;

/** Keeps what matches the query; a matching folder keeps everything inside it. */
export function filterTree(nodes: Node[], query: string): Node[] {
    if (!query) return nodes;
    return nodes.flatMap((node): Node[] => {
        if (!isFolder(node)) {
            return `${node.method} ${node.name} ${node.url}`.toLowerCase().includes(query) ? [node] : [];
        }
        if (node.name.toLowerCase().includes(query)) return [node];
        const items = filterTree(node.items, query);
        return items.length ? [{...node, items}] : [];
    });
}
