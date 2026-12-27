import type { Metadata } from "next";
import { Section } from "@/components/section";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { MonitoringSettingsForm } from "@/modules/monitoring/components/settings-form";
import { getMonitoringSettings } from "@/modules/monitoring/queries";

export const metadata: Metadata = { title: "Monitoring settings" };

export default async function MonitoringSettingsPage() {
  const member = await requireMember(OFFICE_ROLES);
  const settings = await getMonitoringSettings();
  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-muted-foreground">
        When an application is raised for attention. These are your company&apos;s own working limits, not government rules.
      </p>
      <Section id="limits" title="Limits" note="Every change is kept in the audit log">
        <MonitoringSettingsForm
          canEdit={member.role === "owner"}
          initial={{
            inactivityDays: settings.inactivity_threshold_days,
            externalWaitDays: settings.external_wait_threshold_days,
            documentGraceDays: settings.document_grace_days,
            officialWarningDays: settings.official_warning_days,
          }}
        />
      </Section>
    </div>
  );
}
