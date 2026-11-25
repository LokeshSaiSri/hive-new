import { LEAD_FIELDS } from "@/lib/leads/fields";
import { splitFullName } from "@/lib/leads/form-fields";
import type { LeadFormField } from "@/lib/leads/fields";

export function parseLeadFields(fields: LeadFormField[]) {
  const map = new Map(fields.map((field) => [field.name, field.value.trim()]));

  const email = map.get(LEAD_FIELDS.email);
  const phone = map.get(LEAD_FIELDS.phone);
  const firstFromField = map.get(LEAD_FIELDS.firstName);
  const lastFromField = map.get(LEAD_FIELDS.lastName);
  const programme = map.get(LEAD_FIELDS.programmeOfInterest);
  const city = map.get(LEAD_FIELDS.city);

  let firstName = firstFromField;
  let lastName = lastFromField;

  if (firstFromField && !lastFromField) {
    const split = splitFullName(firstFromField);
    firstName = split.firstname;
    lastName = split.lastname;
  }

  return { email, phone, firstName, lastName, programme, city };
}
