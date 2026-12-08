import {createMemo, For, Show} from "solid-js";
import type {Entry} from "../../bindings/wayfare/internal/history";
import {currentCollection} from "../collections";
import {Button, expand, MethodTag, type Method} from "../design-system";
import {openDialog} from "../dialogs";
import {deleteEntry, entries, historyError} from "../history";
import {dayOf, formatTime, statusTone} from "../lib/format";
import {urlPath} from "../lib/url";
import {Menu} from "../menus";
import {active, entryKey, openEntry} from "../store";

const FAILED = 'Failed';

const statusColor = {success: 'text-success', warning: 'text-warning', danger: 'text-danger', info: 'text-info'};

const details = (entry: Entry) => [
    entry.request.url,
    new Date(entry.at).toLocaleString() + (entry.status ? `, ${formatTime(entry.duration)}` : ''),
    entry.bodyLeftOut ? 'The body was too large to keep.' : '',
].filter(Boolean).join('\n');

function HistoryRow(props: {entry: Entry}) {
    return (
        <button
            type="button"
            class="focus-ring flex min-h-[26px] w-full items-center gap-2 rounded-sm px-2 text-left hover:bg-selected/60 aria-[current=true]:bg-selected aria-[current=true]:hover:bg-selected"
            data-menu={Menu.History}
            data-target={props.entry.id}
            aria-current={active().entry === entryKey(props.entry) ? 'true' : 'false'}
            aria-keyshortcuts="Delete"
            title={details(props.entry)}
            onClick={() => openEntry(props.entry)}
            onKeyDown={(e) => {
                // a Mac's delete key is Backspace
                if (e.key !== 'Delete' && e.key !== 'Backspace') return;
                e.preventDefault();
                deleteEntry(props.entry.id);
            }}
        >
            <MethodTag method={props.entry.request.method as Method} class="w-[38px] flex-none"/>
            <span class="min-w-0 flex-1 truncate type-code-sm">{urlPath(props.entry.request.url)}</span>
            <span class={['flex-none type-code-sm', props.entry.status ? statusColor[statusTone(props.entry.status)] : 'text-danger']}>
                {props.entry.status || FAILED}
            </span>
        </button>
    );
}

export function HistoryList(props: {query: string}) {
    const query = () => props.query.trim().toLowerCase();
    const days = createMemo(() => {
        const found = entries().filter((e) => !query()
            || [e.request.url, e.request.method, String(e.status || FAILED)].some((text) => text.toLowerCase().includes(query())));
        const groups: {day: string; entries: Entry[]}[] = [];
        for (const entry of found) {
            const day = dayOf(entry.at);
            if (groups.at(-1)?.day !== day) groups.push({day, entries: []});
            groups.at(-1)!.entries.push(entry);
        }
        return groups;
    });

    return (
        <>
            <For each={days()} keyed={(group) => group.day}>
                {(group) => (
                    <details open>
                        <summary
                            class="focus-ring flex min-h-[26px] list-none items-center gap-1 rounded-sm px-2 type-label text-faint hover:bg-selected/60 [&::-webkit-details-marker]:hidden"
                            onClick={(e) => {
                                // not open yet: the click opens it after this
                                const details = e.currentTarget.parentElement as HTMLDetailsElement;
                                if (!details.open) requestAnimationFrame(() => expand(details.lastElementChild!));
                            }}
                        >
                            {/* the arrow reacts to this day's own details element */}
                            <svg class="size-3.5 flex-none motion-safe:transition-transform [details[open]>summary>&]:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="m9 6 6 6-6 6"/>
                            </svg>
                            {group().day}
                        </summary>
                        <div>
                            <For each={group().entries} keyed={(entry) => entry.id}>
                                {(entry) => <HistoryRow entry={entry()}/>}
                            </For>
                        </div>
                    </details>
                )}
            </For>
            <Show when={!days().length && !historyError()}>
                <p class="px-2 text-muted">{query() ? 'No matching requests' : 'Nothing sent yet. Requests you send are listed here.'}</p>
            </Show>
            <Show when={historyError()}>
                <p class="px-2 pt-2 type-small break-words text-danger select-text" role="alert">{historyError()}</p>
            </Show>
            {/* also the way out of a history that cannot be read */}
            <Show when={entries().length || historyError()}>
                <div class="px-2 pt-3">
                    <Button variant="link" class="type-small" onClick={() => openDialog({kind: 'clearHistory', collection: currentCollection()})}>
                        Clear history
                    </Button>
                </div>
            </Show>
        </>
    );
}
