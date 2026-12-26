import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { homePathFor, type StaffRole } from "./roles";

export type Member = {
  id: string;
  fullName: string;
  email: string;
  role: StaffRole;
  organisationName: string;
  isDemo: boolean;
};

/** The signed-in, active member, or null. Read once per request. */
export const getMember = cache(async (): Promise<Member | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, organisations(name, is_demo)")
    .eq("id", auth.claims.sub)
    .maybeSingle();
  if (error) throw new Error("Could not load your profile", { cause: error });
  // Row-level security returns nothing for a deactivated member.
  if (!data) return null;

  return {
    id: data.id,
    fullName: data.full_name,
    email: data.email,
    role: data.role,
    organisationName: data.organisations.name,
    isDemo: data.organisations.is_demo,
  };
});

/** For pages and layouts. Redirects when the visitor may not see this area. */
export async function requireMember(allowed?: readonly StaffRole[]): Promise<Member> {
  const member = await getMember();
  if (!member) redirect("/no-access");
  if (allowed && !allowed.includes(member.role)) redirect(homePathFor(member.role));
  return member;
}
