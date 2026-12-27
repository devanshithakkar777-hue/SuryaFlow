"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { Toast as ToastPrimitive } from "radix-ui";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Message = { id: number; title: string; tone: "success" | "danger" };

let messages: readonly Message[] = [];
let lastId = 0;
const NONE: readonly Message[] = [];
const listeners = new Set<() => void>();

function set(next: readonly Message[]) {
  messages = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Confirms something small that is done and needs nothing more, such as "Message copied". What a form answers,
 * and every error a person must fix, stays beside the form in a FormMessage.
 */
export function toast(title: string, tone: Message["tone"] = "success") {
  set([...messages.slice(-2), { id: ++lastId, title, tone }]);
}

/** Shows the messages. Both shells hold one, so pages only call `toast()`. */
export function Toaster() {
  const shown = useSyncExternalStore(
    subscribe,
    () => messages,
    () => NONE,
  );
  return (
    <ToastPrimitive.Provider duration={5000} swipeDirection="up">
      {shown.map(({ id, title, tone }) => {
        const Icon = tone === "danger" ? CircleAlert : CircleCheck;
        return (
          <ToastPrimitive.Root
            key={id}
            data-slot="toast"
            onOpenChange={(open) => !open && set(messages.filter((message) => message.id !== id))}
            className="surface flex items-start gap-2.5 bg-popover py-2 pr-2 pl-4 shadow-raised"
          >
            <Icon
              className={cn("mt-1.5 size-4 shrink-0", tone === "danger" ? "text-destructive" : "text-success")}
              aria-hidden
            />
            <ToastPrimitive.Title className="min-w-0 flex-1 py-1 break-words">{title}</ToastPrimitive.Title>
            <ToastPrimitive.Close
              aria-label="Dismiss"
              className="focus-ring flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        );
      })}
      <ToastPrimitive.Viewport className="fixed top-18 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 outline-none" />
    </ToastPrimitive.Provider>
  );
}
