export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const METHODS: Method[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

// Full class names, so Tailwind can find them. The colours are fixed.
export const methodColor: Record<Method, string> = {
    GET: 'text-method-get',
    POST: 'text-method-post',
    PUT: 'text-method-put',
    PATCH: 'text-method-patch',
    DELETE: 'text-method-delete',
};

// The top edge of an open request's tab, at half strength so it stays quiet.
export const methodBorder: Record<Method, string> = {
    GET: 'border-t-method-get/50',
    POST: 'border-t-method-post/50',
    PUT: 'border-t-method-put/50',
    PATCH: 'border-t-method-patch/50',
    DELETE: 'border-t-method-delete/50',
};
