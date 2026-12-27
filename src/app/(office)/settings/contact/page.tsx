import type { Metadata } from "next";
import { Section } from "@/components/section";
import { ContactPhoneForm } from "@/modules/communications/components/contact-phone-form";
import { getContactPhone } from "@/modules/communications/queries";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Customer contact" };

export default async function ContactPage() {
  await requireMember(["owner"]);
  return (
    <div className="max-w-xl">
      <Section id="contact" title="Customer contact">
        <div className="p-5">
          <ContactPhoneForm phone={await getContactPhone()} />
        </div>
      </Section>
    </div>
  );
}
