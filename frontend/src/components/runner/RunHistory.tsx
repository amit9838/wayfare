import {createEffect, createSignal, For, Show} from "solid-js";
import {RunService} from "../../../bindings/wayfare";
import type {Run} from "../../../bindings/wayfare/internal/runs";
import {Button, ErrorText, IconName, Loading, Modal, openContextMenu, StatusIcon} from "../../design-system";
import {dayOf, formatTime} from "../../lib/format";
import {exportRun, REPORT_FORMATS, reportName, runsCleared} from "../../keptRuns";
import {MenuIcon} from "../../menus";
import {openDialog} from "../../dialogs";

const heading = 'h-8 border-b border-border px-3 text-left type-label text-muted';
const cell = 'h-9 border-b border-border px-3 group-last:border-b-0';

/** Offer the report formats of a kept run, under the button that asked. */
export function openExportMenu(button: HTMLElement, collection: string, number: number) {
    const box = button.getBoundingClientRect();
    openContextMenu(box.left, box.bottom + 4, REPORT_FORMATS.map((format) => ({
        label: `${reportName(format)}…`,
        icon: MenuIcon.export,
        run: () => void exportRun(collection, number, format),
    })));
}

// as many as internal/runs keeps (runs.Max)
const RUNS_KEPT = 50;

const clock = (at: number) => new Date(at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

/** The runs kept for a collection, newest first, each to export. */
export function RunHistory(props: {open: boolean; collection: string; onClose: () => void}) {
    const [runs, setRuns] = createSignal<Run[]>([]);
    const [error, setError] = createSignal('');
    // the collection whose runs are on screen: another's are not shown while its own load
    const [shownFor, setShownFor] = createSignal<string | null>(null);
    const loading = () => shownFor() !== props.collection;

    createEffect(
        () => (props.open ? [props.collection, runsCleared()] as const : undefined),
        (asked) => {
            if (!asked) return;
            const [collection] = asked;
            let stale = false;
            RunService.Runs(collection).then(
                (found) => {
                    if (stale) return;
                    setRuns(found ?? []);
                    setError('');
                    setShownFor(collection);
                },
                (e: unknown) => {
                    if (stale) return;
                    setError(`Runs could not be loaded. ${e instanceof Error ? e.message : e}`);
                    setShownFor(collection);
                },
            );
            return () => { stale = true; };
        },
    );

    return (
        <Modal open={props.open} title={`Test history · ${props.collection}`} icon={IconName.History} size="xl" onClose={props.onClose}>
            <div class="h-[min(600px,calc(100vh-190px))] overflow-auto p-4">
                <Show when={!loading()} fallback={<Loading>Loading runs…</Loading>}>
                    <Show when={!error()} fallback={<ErrorText>{error()}</ErrorText>}>
                        <Show when={runs().length} fallback={<p class="py-6 text-center text-faint">No runs yet. A run is kept here when it ends.</p>}>
                            <table class="w-full table-fixed border-separate border-spacing-0">
                                <thead>
                                    <tr>
                                        <th class={[heading, 'w-14']}>#</th>
                                        <th class={[heading, 'w-[22%]']}>Started</th>
                                        <th class={heading}>Ran</th>
                                        <th class={[heading, 'w-[18%]']}>Environment</th>
                                        <th class={[heading, 'w-[16%]']}>Result</th>
                                        <th class={[heading, 'w-20 text-right']}>Time</th>
                                        <th class={[heading, 'w-24']}><span class="sr-only">Export</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <For each={runs()}>
                                        {(run) => {
                                            const total = run.steps?.length ?? 0;
                                            const failed = run.summary.failed;
                                            return (
                                                <tr class="group">
                                                    <td class={[cell, 'type-code-sm text-faint']}>{run.number}</td>
                                                    <td class={[cell, 'truncate type-small text-muted']}>{dayOf(run.at)}, {clock(run.at)}</td>
                                                    <td class={[cell, 'truncate']}>{run.folder || 'Whole collection'}{run.iterations > 1 ? ` × ${run.iterations}` : ''}</td>
                                                    <td class={[cell, 'truncate type-small text-muted']}>{run.environment || 'None'}</td>
                                                    <td class={cell}>
                                                        <span class={['inline-flex items-center gap-1.5 type-small', failed ? 'text-danger' : 'text-success']}>
                                                            <StatusIcon tone={failed ? 'danger' : 'success'}/>
                                                            {failed ? `${failed} of ${total} failed` : run.summary.stopped ? 'Stopped' : `${total} passed`}
                                                        </span>
                                                    </td>
                                                    <td class={[cell, 'text-right type-code-sm text-muted']}>{formatTime(run.summary.millis)}</td>
                                                    <td class={[cell, 'text-right']}>
                                                        <Button variant="ghost" size="sm" aria-haspopup="menu" onClick={(e) => openExportMenu(e.currentTarget, props.collection, run.number)}>Export</Button>
                                                    </td>
                                                </tr>
                                            );
                                        }}
                                    </For>
                                </tbody>
                            </table>
                        </Show>
                    </Show>
                </Show>
            </div>
            <div class="flex min-h-8 items-center gap-3 border-t border-border px-4 py-0.5">
                <p class="min-w-0 flex-1 type-small text-faint">The newest {RUNS_KEPT} runs of this collection are kept, as summaries: no URLs, headers or bodies.</p>
                <Show when={!loading() && runs().length}>
                    <Button variant="ghost" size="sm" onClick={() => openDialog({kind: 'clearRuns', collection: props.collection})}>Clear history</Button>
                </Show>
            </div>
        </Modal>
    );
}
