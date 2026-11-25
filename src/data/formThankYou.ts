import type { ProgramSlug } from "@/data/programPages/types";

/** Legacy thank-you URLs on hiveschool.co — used for post-submit redirects and GTM triggers. */
export const FORM_THANK_YOU_PATHS: Record<ProgramSlug, string> = {
  pgp: "/pgp-revenue-tech-entrepreneurship-form-submitted",
  "ai-marketing": "/ai-marketing-fellowship-form-submitted",
  ug: "/ug-programme-form-submitted",
  "fellowship-gtm-revenue-ai": "/launchpad-form-submitted",
};

export function buildThankYouUrl(course: ProgramSlug, submissionGuid: string): string {
  const path = FORM_THANK_YOU_PATHS[course];
  return `${path}?submissionGuid=${encodeURIComponent(submissionGuid)}`;
}
