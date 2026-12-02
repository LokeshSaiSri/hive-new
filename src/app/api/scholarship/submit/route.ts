import { NextResponse } from "next/server";
import { callCrmScholarship, clientIp } from "@/lib/crm/scholarship";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { status, json } = await callCrmScholarship("submit", { ...body, client_ip: clientIp(request) });
  return NextResponse.json(json, { status });
}
