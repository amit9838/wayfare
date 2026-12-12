import {For, Show} from "solid-js";
import {RunService} from "../../../bindings/wayfare/internal/services/runs";
import type {Run} from "../../../bindings/wayfare/internal/store/runs";
import {Button, EmptyState, ErrorText, IconName, Loading, Modal, openContextMenu, StatusText} from "../../design-system";
import {clock, dayOf, formatTime} from "../../lib/format";
import {exportRun, REPORT_FORMATS, reportName, runsCleared} from "../../keptRuns";
import {createLoad} from "../../load";
import {MenuIcon} from "../../menus";
import {openDialog} from "../../dialogs";
import {CELL, HEADING, TABLE} from "./layout";

const heading = HEADING;
const cell = ['h-9', CELL];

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


/** The runs kept for a collection, newest first, each to export. */
export function RunHistory(props: {open: boolean; collection: string; onClose: () => void}) {
    // asked while open; another collection's runs are not shown while its own load
    const kept = createLoad({
        key: () => (props.open ? props.collection : undefined),
        ask: async (collection: string) => await RunService.Runs(collection) ?? [],
        empty: [] as Run[],
        failure: 'Runs could not be loaded.',
        again: runsCleared,
    });
    const runs = kept.value;
    const error = kept.error;
    const loading = kept.loading;

    return (
        <Modal open={props.open} title={`Test history · ${props.collection}`} icon={IconName.History} size="xl" onClose={props.onClose}>
            <div class="h-[min(600px,calc(100vh-190px))] overflow-auto p-4">
                <Show when={!loading()} fallback={<Loading>Loading runs…</Loading>}>
                    <Show when={!error()} fallback={<ErrorText>{error()}</ErrorText>}>
                        <Show when={runs().length} fallback={<EmptyState class="py-6 text-center">No runs yet. A run is kept here when it ends.</EmptyState>}>
                            <table class={TABLE}>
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
                                                        <StatusText variant={failed ? 'danger' : 'success'} class="type-small">
                                                            {failed ? `${failed} of ${total} failed` : run.summary.stopped ? 'Stopped' : `${total} passed`}
                                                        </StatusText>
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
