import { NextResponse } from "next/server";
import { forwardWebsiteLeadToCrm, getCrmSessionIdFromRequest } from "@/lib/crm/website-lead";
import { getAttributionFromRequest } from "@/lib/crm/attribution-cookies";
import { LEAD_FIELDS, type LeadFormField } from "@/lib/leads/fields";
import { resolvePublicPageUri } from "@/lib/leads/page-uri";
import { trackLeadConversion } from "@/lib/tracking/server-events";
import type { LeadTrackingContext } from "@/lib/tracking/types";
import type { ProgramSlug } from "@/data/programPages/types";
import { buildThankYouUrl } from "@/data/formThankYou";
import { parseLeadFields } from "@/lib/tracking/parse-lead-fields";

const PROGRAM_SLUGS = new Set<ProgramSlug>([
  "pgp",
  "ai-marketing",
  "ug",
  "fellowship-gtm-revenue-ai",
]);

function getClientIp(request: Request): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") ?? undefined;
}

type SubmitBody = {
  course?: string;
  fields?: LeadFormField[];
  pageUri?: string;
  pageName?: string;
  session_id?: string;
  tracking?: LeadTrackingContext;
};

/** Legacy form route, kept for older embeds — sends to the CRM. Prefer /api/admissions. */
export async function POST(request: Request) {
  let body: SubmitBody;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const course = body.course;
  if (!course || !PROGRAM_SLUGS.has(course as ProgramSlug)) {
    return NextResponse.json({ error: "A valid course is required" }, { status: 400 });
  }

  if (!Array.isArray(body.fields) || body.fields.length === 0) {
    return NextResponse.json({ error: "Form fields are required" }, { status: 400 });
  }

  const courseSlug = course as ProgramSlug;
  const lead = parseLeadFields(body.fields);
  const fieldMap = new Map(body.fields.map((field) => [field.name, field.value.trim()]));
  const sessionId =
    body.session_id?.trim() || getCrmSessionIdFromRequest(request) || null;
  const trackingPageUri = resolvePublicPageUri(body.pageUri) ?? body.pageUri;
  const eventId = body.tracking?.eventId ?? crypto.randomUUID();

  const name = [lead.firstName, lead.lastName].filter(Boolean).join(" ");
  if (!name || !lead.phone) {
    return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });
  }

  const crm = await forwardWebsiteLeadToCrm({
    ...getAttributionFromRequest(request),
    name,
    phone: lead.phone,
    email: lead.email ?? null,
    course_id: null,
    source: lead.programme ? `website:${lead.programme}` : `website:${courseSlug}`,
    linkedin: fieldMap.get(LEAD_FIELDS.linkedin) || null,
    session_id: sessionId,
    event_id: eventId,
    fbp: body.tracking?.fbp ?? null,
    fbc: body.tracking?.fbc ?? null,
    page_url: trackingPageUri ?? null,
    client_ip: getClientIp(request) ?? null,
    client_user_agent: body.tracking?.userAgent ?? request.headers.get("user-agent"),
  });

  if (crm.ok) {
    try {
      await trackLeadConversion({
        course: courseSlug,
        fields: body.fields,
        tracking: { ...body.tracking, eventId },
        pageUri: trackingPageUri,
        pageName: body.pageName,
        ipAddress: getClientIp(request),
      });
    } catch (error) {
      console.error("Lead conversion tracking failed in API route:", error);
    }
  }

  return NextResponse.json(
    {
      ok: crm.ok,
      thankYouUrl: buildThankYouUrl(courseSlug, eventId),
      eventId,
      crm,
      ...(crm.ok ? {} : { error: "Could not submit application" }),
    },
    { status: crm.ok ? 200 : 502 },
  );
}
