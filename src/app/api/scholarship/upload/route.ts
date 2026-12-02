import { NextResponse } from "next/server";
import { callCrmScholarship } from "@/lib/crm/scholarship";

/** One-time upload links for scholarship documents (the browser uploads straight to private storage) */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { status, json } = await callCrmScholarship("upload", body);
  return NextResponse.json(json, { status });
}
