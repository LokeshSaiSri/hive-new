import { LEAD_FIELDS } from "@/lib/leads/fields";
import type { LeadFormField } from "@/lib/leads/fields";
import type { ProgramSlug } from "@/data/programPages/types";

export function splitFullName(fullName: string): { firstname: string; lastname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstname: "", lastname: "" };
  if (parts.length === 1) return { firstname: parts[0], lastname: "" };
  return { firstname: parts[0], lastname: parts.slice(1).join(" ") };
}

export function formatLeadPhone(phone: string): string {
  // Digits only: the CRM normalises phone numbers from digits.
  return phone.replace(/\D/g, "");
}

export function mapCourseApplicationFields(
  courseSlug: ProgramSlug,
  form: {
    name: string;
    email: string;
    phone: string;
    linkedin: string;
  }
): LeadFormField[] {
  const { firstname, lastname } = splitFullName(form.name);
  const formattedPhone = formatLeadPhone(form.phone);

  let programmeTitle = "";
  if (courseSlug === "pgp") programmeTitle = "PGP in Revenue, AI & Entrepreneurship";
  else if (courseSlug === "ai-marketing") programmeTitle = "AI Marketing & Entrepreneurship Fellowship";
  else if (courseSlug === "ug") programmeTitle = "Undergraduate Programme";
  else if (courseSlug === "fellowship-gtm-revenue-ai") programmeTitle = "Fellowship: GTM, Revenue & AI";

  return [
    { name: LEAD_FIELDS.firstName, value: firstname },
    { name: LEAD_FIELDS.lastName, value: lastname },
    { name: LEAD_FIELDS.email, value: form.email },
    { name: LEAD_FIELDS.phone, value: formattedPhone },
    { name: "phone", value: formattedPhone },
    { name: LEAD_FIELDS.linkedin, value: form.linkedin },
    { name: LEAD_FIELDS.programmeOfInterest, value: programmeTitle },
  ];
}

export function mapApplyFormFields(form: {
  fullName: string;
  email: string;
  phone: string;
  programme: string;
}): LeadFormField[] {
  const { firstname, lastname } = splitFullName(form.fullName);
  const formattedPhone = formatLeadPhone(form.phone);

  return [
    { name: LEAD_FIELDS.firstName, value: firstname },
    { name: LEAD_FIELDS.lastName, value: lastname },
    { name: LEAD_FIELDS.email, value: form.email },
    { name: LEAD_FIELDS.phone, value: formattedPhone },
    { name: LEAD_FIELDS.programmeOfInterest, value: form.programme },
  ];
}

export function mapPlacementReportFields(form: {
  fullName: string;
  email: string;
  phone: string;
  editionLabel: string;
}): LeadFormField[] {
  const { firstname, lastname } = splitFullName(form.fullName);
  const formattedPhone = formatLeadPhone(form.phone);

  return [
    { name: LEAD_FIELDS.firstName, value: firstname },
    { name: LEAD_FIELDS.lastName, value: lastname },
    { name: LEAD_FIELDS.email, value: form.email },
    { name: LEAD_FIELDS.phone, value: formattedPhone },
    {
      name: "message", // Sending to standard message text field instead of enum
      value: `Requested Placement Report: ${form.editionLabel}`,
    },
  ];
}

export function mapDocumentDownloadFields(form: {
  fullName: string;
  email: string;
  phone: string;
  documentLabel: string;
}): LeadFormField[] {
  const { firstname, lastname } = splitFullName(form.fullName);
  const formattedPhone = formatLeadPhone(form.phone);

  return [
    { name: LEAD_FIELDS.firstName, value: firstname },
    { name: LEAD_FIELDS.lastName, value: lastname },
    { name: LEAD_FIELDS.email, value: form.email },
    { name: LEAD_FIELDS.phone, value: formattedPhone },
    {
      name: "message", // Sending to standard message text field instead of enum
      value: `Requested Document: ${form.documentLabel}`,
    },
  ];
}
