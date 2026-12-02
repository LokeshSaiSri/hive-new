import type { Metadata } from "next";
import { ScholarshipPortal } from "@/components/scholarship/ScholarshipPortal";
import { buildPageMetadata } from "@/lib/seo/metadata";

// Not linked anywhere on the site and kept out of search: only people we send the link to apply.
export const metadata: Metadata = buildPageMetadata({
  title: "Scholarship Portal — HiveSchool",
  description: "Apply for a HiveSchool scholarship.",
  path: "/scholarship-portal",
  noIndex: true,
});

export default function ScholarshipPortalPage() {
  return <ScholarshipPortal />;
}
