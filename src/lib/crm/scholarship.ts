/** Scholarship portal → CRM (server only). Documents never pass through the website: the CRM
 * hands out one-time upload links to its private bucket and the browser uploads directly. */
export async function callCrmScholarship(path: "upload" | "submit", body: unknown) {
  const crmBase = process.env.CRM_BASE_URL?.replace(/\/+$/, "");
  const apiKey = process.env.CRM_TRACK_API_KEY;
  if (!crmBase || !apiKey) {
    return { status: 500, json: { error: "Applications are not open right now. Please try again later." } };
  }
  try {
    const res = await fetch(`${crmBase}/api/scholarships/public/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      console.error(`scholarship ${path}: CRM responded ${res.status}`, json?.error ?? "");
      // Validation messages (400) are written for students; anything else gets a plain retry message
      const error =
        res.status === 400 && typeof json?.error === "string"
          ? json.error
          : path === "upload"
            ? "We couldn't upload this file right now. Please try again in a few minutes."
            : "We couldn't submit your application right now. Your answers are saved; please try again in a few minutes.";
      return { status: res.status === 400 ? 400 : 502, json: { error } };
    }
    return { status: res.status, json: json ?? {} };
  } catch (error) {
    console.error(`scholarship ${path} failed:`, error);
    return { status: 502, json: { error: "We couldn't reach the server. Please try again." } };
  }
}

export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return request.headers.get("x-real-ip");
}
