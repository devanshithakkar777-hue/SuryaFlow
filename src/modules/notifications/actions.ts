"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/modules/identity/session";
import { messageTarget, type MessageKind } from "./labels";

/** Marks one message as read and opens the page it is about. */
export async function openMessage(form: FormData): Promise<void> {
  const member = await requireMember();
  const id = z.coerce.number().int().positive().parse(form.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("notifications").select("kind, task_id").eq("id", id).maybeSingle();
  if (error) throw new Error("Could not open the update", { cause: error });
  if (!data) redirect(member.role === "field" ? "/field/updates" : "/action-centre");
  const read = await supabase.rpc("mark_notifications_read", { p_id: id });
  // The page still opens. The message then simply stays unread.
  if (read.error) console.error("Mark as read failed", read.error.code, read.error.message);
  revalidatePath("/", "layout");
  redirect(messageTarget(data.kind as MessageKind, data.task_id, member.role));
}

export async function markAllRead(): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read");
  if (error) throw new Error("Could not mark the updates as read", { cause: error });
  revalidatePath("/", "layout");
}
