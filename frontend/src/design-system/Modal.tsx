import {createEffect} from "solid-js";
import type {JSX} from "@solidjs/web";
import {Button} from "./Button";

/**
 * A dialog over the app, built on <dialog> so that focus stays inside it,
 * Escape closes it and focus returns to where it was.
 */
export function Modal(props: {open: boolean; title: string; onClose: () => void; children: JSX.Element}) {
    let dialog!: HTMLDialogElement;

    createEffect(
        () => props.open,
        (open) => {
            if (open && !dialog.open) dialog.showModal();
            else if (!open && dialog.open) dialog.close();
        },
    );

    return (
        <dialog
            ref={dialog}
            class="m-auto w-[460px] rounded-lg border border-border-strong bg-raised text-foreground backdrop:bg-scrim"
            aria-label={props.title}
            onClose={() => props.onClose()}
            // The dialog has no padding, so only a press on the backdrop targets it.
            onPointerDown={(e) => { if (e.target === dialog) dialog.close(); }}
        >
            <div class="flex items-center justify-between border-b border-border py-2 pr-2 pl-4">
                <h2 class="type-subtitle">{props.title}</h2>
                <Button variant="ghost" size="icon" aria-label="Close" onClick={() => dialog.close()}>×</Button>
            </div>
            <div class="p-4">{props.children}</div>
        </dialog>
    );
}
