import type { Metadata } from "next";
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
      <Section id="members" title="Team members" note={`${team.length} people`}>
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
                  <span className="flex items-center gap-3">
                    <Avatar name={person.full_name} />
                    <span>
                      <span className="block font-medium">{person.full_name}</span>
                      <span className="text-xs text-muted-foreground">{person.email}</span>
                    </span>
                  </span>
                </TableCell>
                <TableCell>{ROLE_LABELS[person.role]}</TableCell>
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
