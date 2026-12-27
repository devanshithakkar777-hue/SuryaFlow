import { Phone } from "lucide-react";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";

type Props = {
  /** The company's own number, set by its owner in the settings. */
  phone: string | null;
  /** Who looks after the case. Only known while the task is open. */
  contact?: string;
};

/** Who to ask in the office, with one tap to call. */
export function OfficeContact({ phone, contact }: Props) {
  return (
    <Section id="office" title="Office contact">
      <div className="space-y-4 p-5">
        <div>
          {contact && (
            <p>
              <span className="font-medium">{contact}</span> looks after this application.
            </p>
          )}
          {phone ? (
            <p className="text-muted-foreground tabular-nums">Office phone {phone}</p>
          ) : (
            <p className="text-muted-foreground">
              No office phone number is saved yet. The owner can add it in the settings.
            </p>
          )}
        </div>
        {phone && (
          <Button asChild variant="outline" className="h-12 w-full">
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
              <Phone aria-hidden />
              Call the office
            </a>
          </Button>
        )}
      </div>
    </Section>
  );
}
