import type { Metadata } from "next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listTeam } from "@/modules/identity/queries";
import { ROLE_LABELS } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { AccessButton } from "./access-button";
import { AddMemberForm } from "./add-member-form";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const member = await requireMember(["owner"]);
  const team = await listTeam();
  return (
    <div className="space-y-5">
      <h1>Team</h1>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Access</TableHead>
                <TableHead>
                  <span className="sr-only">Change access</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.map((person) => (
                <TableRow key={person.id}>
                  <TableCell>
                    <span className="block font-medium">{person.full_name}</span>
                    <span className="text-xs text-muted-foreground">{person.email}</span>
                  </TableCell>
                  <TableCell>{ROLE_LABELS[person.role]}</TableCell>
                  <TableCell>{person.is_active ? "Active" : "Turned off"}</TableCell>
                  <TableCell className="text-right">
                    {person.id !== member.id && (
                      <AccessButton memberId={person.id} name={person.full_name} active={person.is_active} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <section aria-labelledby="add-member" className="space-y-4 rounded-md border bg-card p-4">
          <h2 id="add-member">Add a team member</h2>
          <AddMemberForm />
        </section>
      </div>
    </div>
  );
}
