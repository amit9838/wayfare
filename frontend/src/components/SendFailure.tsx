import {Show} from "solid-js";
import {FailureKind, type Failure} from "../../bindings/wayfare/internal/engine";
import {Button} from "../design-system";
import {openEnvironments, openSettings, SettingId} from "../dialogs";
import {Menu} from "../menus";
import {send} from "../store";

// What bears on a way of failing, for those that have something.
const remedies: Partial<Record<FailureKind, {label: string; open: () => void}>> = {
    [FailureKind.FailureTimeout]: {label: 'Change timeout', open: () => openSettings(SettingId.Timeout)},
    [FailureKind.FailureCertificate]: {label: 'TLS settings', open: () => openSettings(SettingId.VerifyTls)},
    [FailureKind.FailureVariable]: {label: 'Environments', open: openEnvironments},
};

/** Why a send brought no response, and what can be done about it. */
export function SendFailure(props: {failure: Failure}) {
    return (
        <div class="m-auto flex max-w-[380px] flex-col items-center gap-3 p-4 text-center" role="alert">
            <span class="flex size-10 flex-none items-center justify-center rounded-full bg-danger/15 text-danger">
                <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M10.3 4 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0M12 9v4M12 17h.01"/>
                </svg>
            </span>
            <div class="flex flex-col gap-1">
                <p class="type-body-strong">{props.failure.title}</p>
                <p class="break-words text-muted select-text" data-menu={Menu.Text}>{props.failure.message}</p>
            </div>
            <Show when={props.failure.detail}>
                <p class="max-w-full rounded-md border border-border bg-surface px-2.5 py-1.5 type-code-sm break-words text-muted select-text" data-menu={Menu.Text}>
                    {props.failure.detail}
                </p>
            </Show>
            <div class="flex flex-wrap justify-center gap-2">
                <Button size="sm" regular onClick={() => void send()}>Try again</Button>
                <Show when={remedies[props.failure.kind]}>
                    {(remedy) => <Button variant="outline" size="sm" regular onClick={() => remedy().open()}>{remedy().label}</Button>}
                </Show>
            </div>
            <Show when={props.failure.attempts > 1}>
                <p class="type-small text-faint">Tried {props.failure.attempts} times.</p>
            </Show>
        </div>
    );
}
