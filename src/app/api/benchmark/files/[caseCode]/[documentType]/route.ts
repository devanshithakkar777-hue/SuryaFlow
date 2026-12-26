import { loadDataset, readCaseFile } from "@/modules/benchmark/dataset";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";

/** One synthetic benchmark document. Only files listed in the dataset can be requested. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/benchmark/files/[caseCode]/[documentType]">,
) {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return new Response(null, { status: 403 });
  const { caseCode, documentType } = await params;
  const item = (await loadDataset()).cases.find((candidate) => candidate.code === caseCode);
  const document = item?.documents.find((candidate) => candidate.type === documentType);
  if (!document) return new Response(null, { status: 404 });
  const { bytes, mimeType } = await readCaseFile(document.file);
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": mimeType, "Cache-Control": "private, no-store" } });
}
