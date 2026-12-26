import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { formatReference } from "@/lib/format";
import { ApplicationForm } from "@/modules/applications/components/application-form";
import { getApplication, listUtilityOptions } from "@/modules/applications/queries";
import { listOfficeOptions } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Edit application" };

export default async function EditApplicationPage({ params }: { params: Promise<{ applicationId: string }> }) {
  await requireMember(OFFICE_ROLES);
  const { applicationId } = await params;
  if (!z.uuid().safeParse(applicationId).success) notFound();
  const [application, utilities, owners] = await Promise.all([
    getApplication(applicationId),
    listUtilityOptions(),
    listOfficeOptions(),
  ]);
  if (!application) notFound();
  return (
    <>
      <PageHeader back={{ href: `/applications/${applicationId}`, label: "Application" }}
        title="Edit application details"
        description={`${formatReference(application.reference_no)}, ${application.customers.full_name}. Changes are kept in the history.`}
      />
      <div className="surface max-w-3xl p-6">
        <ApplicationForm
          target={{ applicationId }}
          initial={{
            utilityCode: application.utility_code,
            consumerNumber: application.consumer_number,
            portalApplicationNo: application.portal_application_no ?? "",
            siteAddress: application.site_address,
            siteCity: application.site_city,
            sitePincode: application.site_pincode,
            capacityKwp: String(application.capacity_kwp),
            financing: application.financing,
            ownerId: application.owner_id,
          }}
          utilities={utilities}
          owners={owners}
        />
      </div>
    </>
  );
}
