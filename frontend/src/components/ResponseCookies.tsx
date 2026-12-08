import {createEffect, createSignal, Show} from "solid-js";
import {RequestService} from "../../bindings/wayfare";
import type {Cookie} from "../../bindings/wayfare/internal/engine";
import {Button, ReadOnlyTable} from "../design-system";
import {Menu} from "../menus";
import {active, clearCookies, collectionOf, cookieChanges} from "../store";

const ends = (cookie: Cookie) => {
    if (cookie.removed) return 'Removed';
    return cookie.expires ? `Expires ${new Date(cookie.expires).toLocaleString()}` : 'No expiry date';
};

const note = (cookie: Cookie) =>
    [cookie.domain, cookie.path, ends(cookie), cookie.secure && 'Secure', cookie.httpOnly && 'HttpOnly'].filter(Boolean).join(' · ');

/** The domain whose stored cookies go with this request, and the button that forgets them. */
export function StoredCookies() {
    const [site, setSite] = createSignal('');

    createEffect(
        () => [collectionOf(active()), active().url, cookieChanges()] as const,
        ([collection, url]) => {
            let stale = false;
            void RequestService.CookieSite(collection, url).then((found) => {
                if (!stale) setSite(found);
            });
            return () => { stale = true; };
        },
    );

    return (
        <Show when={site()}>
            <div class="mt-auto flex flex-none items-center justify-between gap-3 pt-3">
                <p class="min-w-0 type-small break-all text-muted">
                    Cookies are stored for <span class="type-code text-foreground select-text" data-menu={Menu.Text}>{site()}</span>
                </p>
                <Button variant="outline" size="sm" regular class="flex-none" onClick={() => void clearCookies()}>Clear cookies</Button>
            </div>
        </Show>
    );
}

export function ResponseCookies(props: {cookies: Cookie[]}) {
    return <ReadOnlyTable headings={['Name', 'Value']} rows={props.cookies.map((c) => ({name: c.name, value: c.value, note: note(c)}))} menu={Menu.Text}/>;
}
