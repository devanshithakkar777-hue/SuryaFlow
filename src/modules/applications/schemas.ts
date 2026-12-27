import { z } from "zod";
import { todayInIndia } from "@/lib/format";
import { FINANCING_LABELS, keysOf, SOURCE_LABELS, STATUS_LABELS } from "./labels";

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);
const pastDate = z.iso
  .date("Enter a date")
  .refine((value) => value <= todayInIndia(), "The date cannot be in the future");

const details = {
  utilityCode: z.string().min(1, "Choose the DISCOM"),
  consumerNumber: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z/-]{4,20}$/, "Enter the consumer number from the bill, 4 to 20 letters or digits"),
  portalApplicationNo: optionalText(60),
  siteAddress: z.string().trim().min(5, "Enter the site address").max(400, "Use a shorter address"),
  siteCity: z.string().trim().min(2, "Enter the town or city").max(80, "Use a shorter name"),
  sitePincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code"),
  capacityKwp: z.coerce
    .number("Enter the size in kWp")
    .positive("Enter the size in kWp")
    .max(1000, "Enter the size in kWp, not watts"),
  financing: z.enum(keysOf(FINANCING_LABELS), "Choose how it is paid for"),
  ownerId: z.uuid("Choose who looks after this application"),
};

export const createApplicationSchema = z.object({ customerId: z.uuid(), ...details });
export const updateApplicationSchema = z.object({ applicationId: z.uuid(), ...details });
export const DETAIL_FIELDS = Object.keys(details);

export const recordStageSchema = z
  .object({
    applicationId: z.uuid(),
    expectedStageId: z.uuid(),
    kind: z.enum(["advance", "move_back", "import"]),
    toStageId: z.uuid("Choose a stage"),
    occurredOn: pastDate,
    source: z.enum(keysOf(SOURCE_LABELS), "Choose how you know"),
    evidenceDocumentId: z.union([z.uuid(), z.literal("")]),
    note: optionalText(1000),
  })
  .refine((value) => value.kind === "advance" || value.note.length >= 3, {
    path: ["note"],
    message: "Say why you are making this entry",
  });

export const addNoteSchema = z.object({
  applicationId: z.uuid(),
  noteId: z.uuid(),
  body: z.string().trim().min(2, "Write the note").max(2000, "Use at most 2000 characters"),
});

export const changeStatusSchema = z
  .object({
    applicationId: z.uuid(),
    status: z.enum(keysOf(STATUS_LABELS), "Choose a status"),
    /** What the page showed, so a change made by someone else meanwhile is noticed. */
    expectedStatus: z.enum(keysOf(STATUS_LABELS)),
    reason: z.string().trim().min(3, "Give a reason").max(500, "Use at most 500 characters"),
    evidenceDocumentId: z.union([z.uuid(), z.literal("")]).default(""),
  })
  .refine((value) => value.status !== "closed_by_authority" || value.evidenceDocumentId !== "", {
    path: ["evidenceDocumentId"],
    message: "Choose the document that proves it",
  });
