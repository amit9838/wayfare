export enum Method {
    Get = 'GET',
    Post = 'POST',
    Put = 'PUT',
    Patch = 'PATCH',
    Delete = 'DELETE',
    Query = 'QUERY',
}

export const METHODS = Object.values(Method);

// Full class names, so Tailwind can find them. The colours are fixed.
export const methodColor: Record<Method, string> = {
    [Method.Get]: 'text-method-get',
    [Method.Post]: 'text-method-post',
    [Method.Put]: 'text-method-put',
    [Method.Patch]: 'text-method-patch',
    [Method.Delete]: 'text-method-delete',
    // only the five above have colours of their own
    [Method.Query]: 'text-muted',
};

// The top edge of an open request's tab, at half strength so it stays quiet.
export const methodBorder: Record<Method, string> = {
    [Method.Get]: 'border-t-method-get/50',
    [Method.Post]: 'border-t-method-post/50',
    [Method.Put]: 'border-t-method-put/50',
    [Method.Patch]: 'border-t-method-patch/50',
    [Method.Delete]: 'border-t-method-delete/50',
    [Method.Query]: 'border-t-muted/50',
};
