import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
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
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Section id="members" title="Team members" note={`${team.length} ${team.length === 1 ? "person" : "people"}. Open a name to change a role or a password`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="max-sm:hidden">Role</TableHead>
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
                  <span className="flex items-center gap-3">
                    <Avatar name={person.full_name} />
                    <span>
                      <Link href={`/settings/team/${person.id}`} className="block font-medium underline decoration-border underline-offset-4 hover:decoration-current">
                        {person.full_name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{person.email}</span>
                      <span className="block text-xs text-muted-foreground sm:hidden">{ROLE_LABELS[person.role]}</span>
                    </span>
                  </span>
                </TableCell>
                <TableCell className="max-sm:hidden">{ROLE_LABELS[person.role]}</TableCell>
                <TableCell>
                  <Badge variant={person.is_active ? "success" : "neutral"}>{person.is_active ? "Active" : "Turned off"}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  {person.id !== member.id && (
                    <AccessButton memberId={person.id} name={person.full_name} active={person.is_active} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
      <Section id="add-member" title="Add a team member">
        <div className="p-5">
          <AddMemberForm />
        </div>
      </Section>
    </div>
  );
}
