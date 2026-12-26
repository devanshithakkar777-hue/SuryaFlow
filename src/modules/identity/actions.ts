"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { invalidForm, type FormState } from "@/lib/form-state";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { addMemberSchema, changePasswordSchema, setActiveSchema, signInSchema } from "./schemas";
import { getMember } from "./session";

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  const values = { email: text(form, "email") };
  const input = signInSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);
  if (error) {
    const wrongDetails = error.code === "invalid_credentials";
    if (!wrongDetails) console.error("Sign-in failed", error.code, error.message);
    return {
      status: "error",
      message: wrongDetails
        ? "Email or password is incorrect."
        : "Sign-in is unavailable right now. Try again in a minute.",
      values,
    };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function addMember(_previous: FormState, form: FormData): Promise<FormState> {
  const member = await getMember();
  if (member?.role !== "owner") {
    return { status: "error", message: "Only an owner can add team members." };
  }

  const values = {
    fullName: text(form, "fullName"),
    email: text(form, "email"),
    role: text(form, "role"),
  };
  const input = addMemberSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: input.data.email,
    password: input.data.password,
    email_confirm: true,
  });
  if (createError) {
    if (createError.code === "email_exists") {
      return { status: "error", message: "That email already has an account.", values };
    }
    console.error("Create user failed", createError.code, createError.message);
    return { status: "error", message: "The account could not be created. Try again.", values };
  }

  const supabase = await createClient();
  const { error: linkError } = await supabase.rpc("add_team_member", {
    p_user_id: created.user.id,
    p_full_name: input.data.fullName,
    p_role: input.data.role,
  });
  if (linkError) {
    console.error("Link member failed", linkError.code, linkError.message);
    // Leave no sign-in account without a profile, so the owner can retry with the same email.
    const { error: cleanupError } = await admin.auth.admin.deleteUser(created.user.id);
    if (cleanupError) console.error("Orphan sign-in account", created.user.id, cleanupError.message);
    return { status: "error", message: "The member could not be added. Try again.", values };
  }

  revalidatePath("/settings/team");
  return { status: "success", message: `${input.data.fullName} can now sign in.` };
}

export async function setMemberActive(_previous: FormState, form: FormData): Promise<FormState> {
  const member = await getMember();
  if (member?.role !== "owner") {
    return { status: "error", message: "Only an owner can change access." };
  }
  const input = setActiveSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", message: "That request was not valid." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ is_active: input.data.active })
    .eq("id", input.data.memberId)
    .select("id");
  if (error) {
    // Raised by the keep_an_owner trigger.
    if (error.code === "23514") {
      return { status: "error", message: "At least one active owner is required." };
    }
    console.error("Change access failed", error.code, error.message);
    return { status: "error", message: "Access could not be changed. Try again." };
  }
  if (data.length === 0) return { status: "error", message: "That member was not found." };

  revalidatePath("/settings/team");
  return { status: "success" };
}

export async function changePassword(_previous: FormState, form: FormData): Promise<FormState> {
  const member = await getMember();
  if (!member) return { status: "error", message: "Sign in again to change your password." };
  const input = changePasswordSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error);

  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({
    email: member.email,
    password: input.data.currentPassword,
  });
  if (checkError) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: { currentPassword: ["Your current password is incorrect"] },
    };
  }

  const { error } = await supabase.auth.updateUser({ password: input.data.newPassword });
  if (error) {
    if (error.code === "same_password" || error.code === "weak_password") {
      return { status: "error", message: "Choose a different, stronger password." };
    }
    console.error("Change password failed", error.code, error.message);
    return { status: "error", message: "The password could not be changed. Try again." };
  }
  return { status: "success", message: "Password changed." };
}
