import {createEffect, createSignal, Show} from "solid-js";
import {RequestService} from "../../bindings/wayfare";
import type {Cookie} from "../../bindings/wayfare/internal/engine";
import {Button, ReadOnlyTable} from "../design-system";
import {openSettings, SettingId} from "../dialogs";
import {Menu} from "../menus";
import {settings} from "../settings";
import {active, clearCookies, collectionOf, cookieChanges} from "../store";

const ends = (cookie: Cookie) => {
    if (cookie.removed) return 'Removed';
    return cookie.expires ? `Expires ${new Date(cookie.expires).toLocaleString()}` : 'No expiry date';
};

const note = (cookie: Cookie) =>
    [cookie.domain, cookie.path, ends(cookie), cookie.secure && 'Secure', cookie.httpOnly && 'HttpOnly'].filter(Boolean).join(' · ');

/**
 * The domain whose stored cookies go with this request, and the button that
 * forgets them; or that cookies are off.
 */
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

    const off = (
        <p class="mt-auto flex-none pt-3 type-small text-muted">
            Cookies are off, so none are sent or kept.{' '}
            <Button variant="link" aria-label="Change Cookies in settings" onClick={() => openSettings(SettingId.Cookies)}>Change</Button>
        </p>
    );

    return (
        <Show when={settings().cookies} fallback={off}>
            <Show when={site()}>
                <div class="mt-auto flex flex-none items-center justify-between gap-3 pt-3">
                    <p class="min-w-0 type-small break-all text-muted">
                        Cookies are stored for <span class="type-code text-foreground select-text" data-menu={Menu.Text}>{site()}</span>
                    </p>
                    <Button variant="outline" size="sm" regular class="flex-none" onClick={() => void clearCookies()}>Clear cookies</Button>
                </div>
            </Show>
        </Show>
    );
}

export function ResponseCookies(props: {cookies: Cookie[]}) {
    return <ReadOnlyTable headings={['Name', 'Value']} rows={props.cookies.map((c) => ({name: c.name, value: c.value, note: note(c)}))} menu={Menu.Text}/>;
}
