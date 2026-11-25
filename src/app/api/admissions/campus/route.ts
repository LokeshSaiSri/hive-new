import { NextResponse } from "next/server";
import { sendLeadCampusToCrm } from "@/lib/crm/website-lead";
import { isCampusOption, readCampusToken } from "@/lib/leads/campus-token";

/** PGP thank-you page → preferred campus on the lead that was just created. */
export async function POST(request: Request) {
  let body: { token?: unknown; campus?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!isCampusOption(body.campus)) {
    return NextResponse.json({ error: "Pick Gurugram, Bangalore or Not sure yet" }, { status: 400 });
  }

  const leadId = typeof body.token === "string" ? readCampusToken(body.token) : null;
  if (!leadId) {
    return NextResponse.json({ error: "This link has expired" }, { status: 400 });
  }

  const crm = await sendLeadCampusToCrm(leadId, body.campus);
  if (!crm.ok) {
    return NextResponse.json({ error: "Could not save your campus. Please try again." }, { status: 502 });
  }

  return NextResponse.json({ ok: true, campus: body.campus });
}
