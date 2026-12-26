"use client";

import { AlertDialog } from "radix-ui";
import { Button, buttonVariants } from "@/components/ui/button";

type Props = {
  /** The button that opens the dialog. */
  trigger: React.ReactNode;
  title: string;
  /** What will happen, and whether it can be undone. */
  children: React.ReactNode;
  /** Names the effect, such as "Turn off access". Never "OK". */
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
};

/** Asks before a step that is hard to undo. Focus starts on Cancel. */
export function ConfirmDialog({ trigger, title, children, confirmLabel, destructive, onConfirm }: Props) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay data-slot="sheet-overlay" className="fixed inset-0 z-50 bg-brand-deep/40" />
        <AlertDialog.Content
          data-slot="dialog-content"
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-popover p-6 shadow-raised outline-none"
        >
          <AlertDialog.Title className="text-base font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2 text-muted-foreground">{children}</div>
          </AlertDialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline">Cancel</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action
              onClick={onConfirm}
              className={buttonVariants({ variant: destructive ? "destructive" : "default" })}
            >
              {confirmLabel}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
