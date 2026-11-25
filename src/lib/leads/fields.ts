/** One field of a website lead form, as posted to the admissions and download routes. */
export type LeadFormField = {
  name: string;
  value: string;
};

/** Field names the website forms use for a lead's contact details. */
export const LEAD_FIELDS = {
  firstName: "firstname",
  lastName: "lastname",
  email: "email",
  phone: "phone",
  linkedin: "hs_linkedin_url",
  city: "city",
  programmeOfInterest: "programme_of_interest",
} as const;
