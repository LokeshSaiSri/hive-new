import { NextResponse } from "next/server";
import {
  PLACEMENT_REPORT_ACCESS_COOKIE,
  getPlacementReportEdition,
} from "@/data/placementReportAccess";
import { getGatedDocumentById, getGatedDocumentFileHref } from "@/data/gatedDocuments";
import { forwardWebsiteLeadToCrm, getCrmSessionIdFromRequest } from "@/lib/crm/website-lead";
import { getAttributionFromRequest } from "@/lib/crm/attribution-cookies";
import type { LeadFormField } from "@/lib/leads/fields";
import { resolvePublicPageUri } from "@/lib/leads/page-uri";
import { parseLeadFields } from "@/lib/tracking/parse-lead-fields";

type SubmitBody = {
  edition?: string;
  document?: string;
  fields?: LeadFormField[];
  pageUri?: string;
  pageName?: string;
  session_id?: string;
};

export async function POST(request: Request) {
  let body: SubmitBody;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const edition = body.edition ? getPlacementReportEdition(body.edition) : undefined;
  const gatedDocument = body.document ? getGatedDocumentById(body.document) : undefined;

  if (!edition && !gatedDocument) {
    return NextResponse.json(
      { error: "A valid report edition or document is required" },
      { status: 400 },
    );
  }

  if (!Array.isArray(body.fields) || body.fields.length === 0) {
    return NextResponse.json({ error: "Form fields are required" }, { status: 400 });
  }

  const lead = parseLeadFields(body.fields);
  const name = [lead.firstName, lead.lastName].filter(Boolean).join(" ");
  const crm =
    !name || !lead.phone
      ? { ok: false, error: "Name and phone are required for CRM submission" }
      : await forwardWebsiteLeadToCrm({
            ...getAttributionFromRequest(request),
            name,
            phone: lead.phone,
            email: lead.email ?? null,
            course_id: null,
            source: edition
              ? `website:placement-report:${edition.id}`
              : `website:document:${gatedDocument!.crmSourceId ?? gatedDocument!.id}`,
            linkedin: null,
            session_id:
              body.session_id?.trim() || getCrmSessionIdFromRequest(request) || null,
          });
  if (!crm.ok) console.error("CRM lead submission failed for download:", crm.error);

  // Downloads still succeed for the visitor even if the CRM write fails.
  const downloadUrl = edition
    ? `/api/placement-report/download?edition=${encodeURIComponent(edition.id)}`
    : getGatedDocumentFileHref(gatedDocument!);

  const response = NextResponse.json({
    ok: true,
    downloadUrl,
    editionId: edition?.id,
    documentId: gatedDocument?.id,
    pageUri: resolvePublicPageUri(body.pageUri) ?? body.pageUri,
    crm,
  });

  if (edition) {
    response.cookies.set(PLACEMENT_REPORT_ACCESS_COOKIE, edition.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60,
      path: "/",
    });
  }

  return response;
}
