import {For} from "solid-js";
import {Button} from "../design-system";
import {openSettings, SettingId} from "../dialogs";
import {settings} from "../settings";

/** How this request will be sent. Each is a setting of the app, changed in Settings. */
export function RequestSettings() {
    const rows = () => {
        const {followRedirects, reuseConnections, cookies, retries} = settings();
        return [
            {
                id: SettingId.FollowRedirects,
                name: 'Follow redirects',
                about: followRedirects ? 'A 3xx response is followed.' : 'A 3xx response is shown as it arrives.',
                on: followRedirects,
                value: followRedirects ? 'On' : 'Off',
            },
            {
                id: SettingId.ReuseConnections,
                name: 'Reuse connections',
                about: reuseConnections ? 'An open connection is used again.' : 'Every send opens a new connection.',
                on: reuseConnections,
                value: reuseConnections ? 'On' : 'Off',
            },
            {
                id: SettingId.Cookies,
                name: 'Cookies',
                about: cookies ? 'Stored cookies are sent, and new ones are kept.' : 'Cookies are neither sent nor kept.',
                on: cookies,
                value: cookies ? 'On' : 'Off',
            },
            {
                id: SettingId.Retries,
                name: 'Retries',
                about: retries ? 'A failed send is tried again.' : 'A failed send is not tried again.',
                on: retries > 0,
                value: retries ? String(retries) : 'Off',
            },
        ];
    };

    return (
        <>
            <ul class="flex-none divide-y divide-border">
                <For each={rows()} keyed={false}>
                    {(row) => (
                        <li class="px-1 py-3 first:pt-0">
                            <div class="flex items-center gap-2 type-small">
                                <p class="type-body-strong">{row().name}</p>
                                <Button variant="link" aria-label={`Change ${row().name} in settings`} onClick={() => openSettings(row().id)}>
                                    Change
                                </Button>
                                <span class={['ml-auto min-w-9 flex-none rounded-full px-2 text-center type-small', row().on ? 'bg-success/20 text-success' : 'bg-selected text-muted']}>
                                    {row().value}
                                </span>
                            </div>
                            <p class="type-small text-muted">{row().about}</p>
                        </li>
                    )}
                </For>
            </ul>
            <p class="px-1 type-small text-faint">These apply to every request.</p>
        </>
    );
}
