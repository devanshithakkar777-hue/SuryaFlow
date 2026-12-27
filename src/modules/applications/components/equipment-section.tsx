import { PackageOpen } from "lucide-react";
import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { EQUIPMENT_LABELS } from "../labels";
import type { ApplicationDetail } from "../queries";
import { EquipmentForm, RemoveEquipmentForm } from "./equipment-form";

type Props = { applicationId: string; equipment: ApplicationDetail["equipment"]; canChange: boolean };

/** What was installed: make, model, quantity and serial numbers. Typed by staff, not checked against any register. */
export function EquipmentSection({ applicationId, equipment, canChange }: Props) {
  return (
    <Section foldOnPhone id="equipment" title="Equipment" note="Recorded by staff">
      {equipment.length === 0 ? (
        <EmptyState icon={PackageOpen} title="No equipment recorded">
          {canChange
            ? "Record the panels, inverter and meter with their serial numbers once they are chosen or installed."
            : "Nothing was recorded before this application was closed."}
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {equipment.map((item) => {
            const missing = item.quantity - item.serial_numbers.length;
            return (
              <li key={item.id}>
                <div className="grid gap-x-6 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                  <div className="min-w-0 break-words">
                    <p className="font-medium">
                      {item.make} {item.model}
                    </p>
                    <p className="text-muted-foreground">
                      {EQUIPMENT_LABELS[item.kind]}, {item.quantity} {item.quantity === 1 ? "unit" : "units"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    {item.serial_numbers.length > 0 && (
                      <p className="font-mono text-xs leading-relaxed break-words">
                        <span className="sr-only">Serial numbers: </span>
                        {item.serial_numbers.join(", ")}
                      </p>
                    )}
                    {missing > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {item.serial_numbers.length === 0
                          ? "No serial number recorded"
                          : `${missing} of ${item.quantity} serial numbers not recorded`}
                      </p>
                    )}
                  </div>
                </div>
                {canChange && (
                  <Disclosure
                    label={
                      <>
                        Change or remove
                        <span className="sr-only">
                          {" "}
                          {item.make} {item.model}
                        </span>
                      </>
                    }
                  >
                    <div className="space-y-6">
                      <EquipmentForm key={item.updated_at} applicationId={applicationId} item={item} />
                      <RemoveEquipmentForm equipmentId={item.id} />
                    </div>
                  </Disclosure>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {canChange && (
        <div className="border-t">
          <Disclosure label="Add equipment">
            <EquipmentForm applicationId={applicationId} />
          </Disclosure>
        </div>
      )}
    </Section>
  );
}
