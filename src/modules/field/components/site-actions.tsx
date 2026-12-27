import { MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Calls the customer or opens the address in the phone's map. */
export function SiteActions({ phone, address }: { phone: string; address: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Button asChild variant="outline" className="h-12">
        <a href={`tel:+91${phone}`}>
          <Phone aria-hidden />
          Call customer
        </a>
      </Button>
      <Button asChild variant="outline" className="h-12">
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
          target="_blank"
          rel="noreferrer"
        >
          <MapPin aria-hidden />
          Open map
        </a>
      </Button>
    </div>
  );
}
