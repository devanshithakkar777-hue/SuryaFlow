import "server-only";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { CUSTOMER_PAGE_SIZE } from "./workspace";

const customerRowSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  application_count: z.number(),
  live_count: z.number(),
});
export type CustomerRow = z.infer<typeof customerRowSchema>;

export async function listCustomers({ search, page }: { search: string; page: number }) {
  const supabase = await createClient();
  let query = supabase
    .from("customer_list")
    .select("id, full_name, phone, email, application_count, live_count", { count: "exact" })
    .order("full_name")
    .order("id")
    .range((page - 1) * CUSTOMER_PAGE_SIZE, page * CUSTOMER_PAGE_SIZE - 1);
  if (search) query = query.like("search_text", containsPattern(search));
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load customers", { cause: error });
  return { customers: z.array(customerRowSchema).parse(data ?? []), total: count ?? 0 };
}

export async function getCustomer(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select(
      `id, full_name, phone, email, created_at,
       applications(id, reference_no, status, site_city, capacity_kwp, utility_code, scheme_stages(label))`,
    )
    .eq("id", id)
    .order("reference_no", { referencedTable: "applications", ascending: false })
    .maybeSingle();
  if (error) throw new Error("Could not load the customer", { cause: error });
  return data;
}
