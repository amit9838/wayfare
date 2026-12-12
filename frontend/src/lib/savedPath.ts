// Where a saved request is kept. A place is "collection" or "collection/folder";
// a request's path is its place and its file: "collection/file.yaml" or
// "collection/folder/file.yaml". Folders hold no folders, and Go refuses a
// collection or folder name with a slash in it, so a slash always separates.

const SLASH = '/';

/** A collection, and a folder in it, or "" for none. */
export type Place = {collection: string; folder: string};

/** A place written as "collection" or "collection/folder", taken apart. */
export function readPlace(place: string): Place {
    const [collection, folder = ''] = place.split(SLASH);
    return {collection, folder};
}

/** A place written as "collection/folder", or "collection" if it is in no folder. */
export const placeText = (place: Place) => (place.folder ? `${place.collection}${SLASH}${place.folder}` : place.collection);

/** The place a saved request is kept in, from its path. */
export const requestPlace = (path: string) => readPlace(path.slice(0, path.lastIndexOf(SLASH)));
