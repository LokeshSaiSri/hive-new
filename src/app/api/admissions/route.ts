import { NextResponse } from "next/server";
import { buildThankYouUrl } from "@/data/formThankYou";
import type { ProgramSlug } from "@/data/programPages/types";
import { forwardWebsiteLeadToCrm, getCrmSessionIdFromRequest } from "@/lib/crm/website-lead";
import { getAttributionFromRequest } from "@/lib/crm/attribution-cookies";
import { createCampusToken } from "@/lib/leads/campus-token";
import { LEAD_FIELDS, type LeadFormField } from "@/lib/leads/fields";
import { resolvePublicPageUri } from "@/lib/leads/page-uri";
import { parseLeadFields } from "@/lib/tracking/parse-lead-fields";
import { trackLeadConversion } from "@/lib/tracking/server-events";
import type { LeadTrackingContext } from "@/lib/tracking/types";

const PROGRAM_SLUGS = new Set<ProgramSlug>([
  "pgp",
  "ai-marketing",
  "ug",
  "fellowship-gtm-revenue-ai",
]);

type AdmissionsBody = {
  name?: string;
  phone?: string;
  email?: string | null;
  course?: string;
  course_id?: string | null;
  cohort_id?: string | null;
  source?: string | null;
  linkedin?: string | null;
  years_experience?: number | string | null;
  preferred_industry?: string | null;
  intent_score?: number | null;
  session_id?: string | null;
  fields?: LeadFormField[];
  pageUri?: string;
  pageName?: string;
  tracking?: LeadTrackingContext;
};

function getClientIp(request: Request): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") ?? undefined;
}

/** Website application forms → HiveSchool CRM. */
export async function POST(request: Request) {
  let body: AdmissionsBody;

  try {
    body = (await request.json()) as AdmissionsBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const fields = Array.isArray(body.fields) ? body.fields : [];
  const parsed = fields.length > 0 ? parseLeadFields(fields) : null;
  const fieldMap = new Map(fields.map((field) => [field.name, field.value.trim()]));

  const name =
    body.name?.trim() ||
    [parsed?.firstName, parsed?.lastName].filter(Boolean).join(" ").trim();
  const phone = body.phone?.trim() || parsed?.phone?.trim() || "";
  const email = body.email ?? parsed?.email ?? null;
  const linkedin = body.linkedin ?? fieldMap.get(LEAD_FIELDS.linkedin) ?? null;

  if (!name || !phone) {
    return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });
  }

  const courseSlug =
    (body.course && PROGRAM_SLUGS.has(body.course as ProgramSlug)
      ? (body.course as ProgramSlug)
      : undefined) ??
    (body.course_id && PROGRAM_SLUGS.has(body.course_id as ProgramSlug)
      ? (body.course_id as ProgramSlug)
      : undefined);

  const sessionId =
    body.session_id?.trim() || getCrmSessionIdFromRequest(request) || null;
  const eventId = body.tracking?.eventId ?? crypto.randomUUID();
  const trackingPageUri = resolvePublicPageUri(body.pageUri) ?? body.pageUri;

  const programmeLabel =
    parsed?.programme ||
    (courseSlug ? courseSlug : undefined) ||
    (typeof body.course_id === "string" && body.course_id.trim()
      ? body.course_id.trim()
      : undefined);

  const crm = await forwardWebsiteLeadToCrm({
    ...getAttributionFromRequest(request),
    name,
    phone,
    email,
    course_id: body.course_id ?? null,
    cohort_id: body.cohort_id ?? null,
    // A bare "website" source (sent by the apply forms) dropped the programme, so
    // the CRM couldn't tell UG / PGP / AI Marketing — always attach the programme.
    source:
      body.source?.trim() && body.source.trim() !== "website"
        ? body.source.trim()
        : programmeLabel
          ? `website:${programmeLabel}`
          : "website",
    linkedin,
    years_experience: body.years_experience ?? null,
    preferred_industry: body.preferred_industry ?? null,
    intent_score: body.intent_score ?? null,
    session_id: sessionId,
    event_id: eventId,
    fbp: body.tracking?.fbp ?? null,
    fbc: body.tracking?.fbc ?? null,
    page_url: trackingPageUri ?? null,
    client_ip: getClientIp(request) ?? null,
    client_user_agent: body.tracking?.userAgent ?? request.headers.get("user-agent"),
  });

  // Meta / GA4 Lead event once the lead is saved in the CRM.
  if (crm.ok && courseSlug) {
    try {
      await trackLeadConversion({
        course: courseSlug,
        fields,
        lead: {
          email: email ?? undefined,
          phone,
          firstName: name.split(/\s+/)[0],
          lastName: name.split(/\s+/).slice(1).join(" ") || undefined,
        },
        tracking: { ...body.tracking, eventId },
        pageUri: trackingPageUri,
        pageName: body.pageName,
        ipAddress: getClientIp(request),
      });
    } catch (error) {
      console.error("Lead conversion tracking failed in admissions route:", error);
    }
  }

  let thankYouUrl = courseSlug ? buildThankYouUrl(courseSlug, eventId) : undefined;

  // PGP thank-you page asks which campus; the token ties that answer to this lead.
  if (thankYouUrl && courseSlug === "pgp" && crm.ok && crm.id) {
    const campusToken = createCampusToken(crm.id);
    if (campusToken) thankYouUrl += `&t=${encodeURIComponent(campusToken)}`;
  }

  return NextResponse.json(
    {
      ok: crm.ok,
      eventId,
      thankYouUrl,
      crm,
      ...(crm.ok ? {} : { error: "Could not submit application. Please try again." }),
    },
    { status: crm.ok ? 200 : 502 },
  );
}
