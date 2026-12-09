import {createEffect} from "solid-js";
import type {JSX} from "@solidjs/web";

/**
 * A dialog over the app, built on <dialog> so that focus stays inside it,
 * Escape closes it and focus returns to where it was.
 */
export function Modal(props: {
    open: boolean;
    title: string;
    onClose: () => void;
    /**
     * `lg` is wider, for content with its own sidebar. `full` fills the window but
     * for a margin. Both lay their content out edge to edge.
     */
    size?: 'md' | 'lg' | 'xl' | 'full';
    /** The path of a 24×24 stroke icon before the title, for a dialog that is a place of its own (Settings, Environments). */
    icon?: string;
    children: JSX.Element;
}) {
    let dialog!: HTMLDialogElement;
    let heading!: HTMLHeadingElement;

    createEffect(
        () => props.open,
        (open) => {
            if (open && !dialog.open) {
                dialog.showModal();
                // showModal picks the close button. Start where the content asks to (on the
                // control inside, if it marks a row), its text selected if it is a field,
                // or else on the title, so that nothing looks chosen.
                const asked = dialog.querySelector<HTMLElement>('[data-autofocus]');
                const start = asked?.querySelector<HTMLElement>('input, button') ?? asked ?? heading;
                start.focus();
                if (start instanceof HTMLInputElement) start.select();
            } else if (!open && dialog.open) dialog.close();
        },
    );

    return (
        <dialog
            ref={dialog}
            class={[
                'm-auto rounded-lg border border-border-strong/50 bg-pane text-foreground backdrop:bg-scrim',
                'motion-safe:open:animate-dialog motion-safe:backdrop:animate-fade',
                // flex only while open: a closed dialog must stay undisplayed
                props.size === 'full' ? 'h-[calc(100vh-64px)] max-h-none w-[calc(100vw-64px)] max-w-none flex-col overflow-hidden open:flex' : props.size === 'xl' ? 'w-[min(1040px,calc(100vw-64px))]' : props.size === 'lg' ? 'w-[760px]' : 'w-[460px]',
            ]}
            aria-label={props.title}
            onClose={() => props.onClose()}
            // The dialog has no padding, so only a press on the backdrop targets it.
            onPointerDown={(e) => { if (e.target === dialog) dialog.close(); }}
        >
            <div class="flex h-9 flex-none items-center justify-between border-b border-border pl-4">
                <h2 ref={heading} tabindex={-1} class="flex items-center gap-2 type-body-strong outline-none">
                    {props.icon ? (
                        <svg class="size-4 flex-none text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d={props.icon}/>
                        </svg>
                    ) : null}
                    {props.title}
                </h2>
                {/* fills the header's corner; its own corner follows the dialog's, inside the border */}
                <button
                    type="button"
                    class="focus-ring flex h-full w-10 flex-none items-center justify-center rounded-tr-[9px] text-muted hover:bg-selected hover:text-foreground"
                    aria-label="Close"
                    onClick={() => dialog.close()}
                >
                    <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                        <path d="M18 6 6 18M6 6l12 12"/>
                    </svg>
                </button>
            </div>
            <div class={props.size === 'full' ? 'flex min-h-0 flex-1 flex-col' : {'p-4': props.size !== 'lg' && props.size !== 'xl'}}>{props.children}</div>
        </dialog>
    );
}
