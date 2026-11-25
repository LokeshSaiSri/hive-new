import type { Metadata } from "next";
import { FormSubmittedPage } from "@/components/pages/FormSubmittedPage";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Application received — HiveSchool",
  description: "Your HiveSchool application has been received.",
  path: "/pgp-revenue-tech-entrepreneurship-form-submitted",
  noIndex: true,
});

export default async function PgpFormSubmittedPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const { t } = await searchParams;
  return (
    <FormSubmittedPage
      programme="PGP in Revenue, Tech and Entrepreneurship"
      applyHref="/#programmes"
      campusToken={typeof t === "string" && t.length > 0 ? t : undefined}
    />
  );
}
