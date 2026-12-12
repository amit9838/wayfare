// The stored cookies that go with the active request, as Go's cookie jars hold them.
import {createEffect, createRoot, createSignal} from "solid-js";
import {RequestService, type StoredCookies} from "../bindings/wayfare/internal/services/requests";
import {environmentChanges} from "./environments";
import {settings} from "./settings";
import {active, collectionOf, sendsEnded} from "./store";

// Counts the times the jars were changed from here; the store counts the sends, which may change them too.
const [cookieChanges, setCookieChanges] = createSignal(0);
const cookiesChanged = () => setCookieChanges((n) => n + 1);

const NO_COOKIES: StoredCookies = {site: '', cookies: []};

/** The stored cookies that would go with the active request; none while cookies are off. */
const [storedCookies, setStoredCookies] = createSignal(NO_COOKIES);
export {storedCookies};

createRoot(() => createEffect(
    () => [settings().cookies, collectionOf(active()), settings().environment, active().url, cookieChanges(), sendsEnded(), environmentChanges()] as const,
    ([on, collection, environment, url]) => {
        let stale = false;
        const asked = on ? RequestService.Cookies(collection, environment, url) : Promise.resolve(NO_COOKIES);
        void asked.catch(() => NO_COOKIES).then((found) => {
            if (!stale) setStoredCookies(found);
        });
        return () => { stale = true; };
    },
));

/** Forget the stored cookies of one name that go with the active request. */
export async function removeCookie(name: string) {
    const request = active();
    await RequestService.RemoveCookie(collectionOf(request), settings().environment, request.url, name);
    cookiesChanged();
}

/** Forget the cookies for the domain of the active tab's URL. */
export async function clearCookies() {
    const request = active();
    await RequestService.ClearCookies(collectionOf(request), settings().environment, request.url);
    cookiesChanged();
}
