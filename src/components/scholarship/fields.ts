/** Scholarship portal: the three scholarships and every question. Keys must match the CRM
 * (hive CRM src/lib/scholarships/constants.ts), which stores and labels them. */

export type ScholarshipId = "need" | "builder" | "beyond";

export const SCHOLARSHIPS: Record<ScholarshipId, { name: string; short: string; blurb: string; needs: string[] }> = {
  need: {
    name: "Financial Need Scholarship",
    short: "Financial Need",
    blurb: "For students whose family circumstances make the full programme fee difficult to meet.",
    needs: ["Household income proof (ITR / salary slips)", "Last 6 months bank statements", "Statement of Purpose"],
  },
  builder: {
    name: "Builder Scholarship",
    short: "Builder",
    blurb: "For students who are building a startup of their own and can show evidence of what they have built.",
    needs: ["Startup details and traction", "Proof of venture (incorporation, product, revenue)", "Statement of Purpose"],
  },
  beyond: {
    name: "Above and Beyond Scholarship",
    short: "Above and Beyond",
    blurb: "For students with an exceptional academic record, strong work ethic and an outstanding profile.",
    needs: ["Academic transcripts", "Resume and achievements", "Statement of Purpose"],
  },
};
export const SCHOLARSHIP_IDS = Object.keys(SCHOLARSHIPS) as ScholarshipId[];

export const PROGRAMMES = [
  "PGP in Revenue, AI & Entrepreneurship",
  "AI Marketing & Entrepreneurship Fellowship",
  "Undergraduate Programme",
  "Fellowship: GTM, Revenue & AI",
];
export const COHORTS = ["2026–27", "2027–28"];

export const MAX_FILE_MB = 10;
export const FILE_EXT = ["pdf", "jpg", "jpeg", "png", "doc", "docx", "ppt", "pptx"];

export type Field =
  | { kind: "text" | "email" | "tel" | "url" | "number" | "date"; key: string; label: string; ph?: string; hint?: string; full?: boolean; required?: boolean }
  | { kind: "select"; key: string; label: string; options: string[]; full?: boolean; required?: boolean }
  | { kind: "area"; key: string; label: string; hint?: string; ph?: string; required?: boolean }
  | { kind: "chips"; key: string; label: string; options: string[] }
  | { kind: "file"; key: string; label: string; sub: string; required?: boolean };

export const PROFILE: Field[] = [
  { kind: "text", key: "name", label: "Full name", ph: "As on your ID", full: true, required: true },
  { kind: "email", key: "email", label: "Email", ph: "you@example.com", required: true },
  { kind: "tel", key: "phone", label: "Phone", ph: "+91", required: true },
  { kind: "select", key: "programme", label: "Programme", options: PROGRAMMES, required: true },
  { kind: "select", key: "cohort", label: "Cohort", options: COHORTS },
  { kind: "text", key: "city", label: "City of residence" },
  { kind: "date", key: "dob", label: "Date of birth" },
  { kind: "select", key: "rounds", label: "Admission rounds completed", options: ["Round 1", "Round 2", "Round 3", "All 3 rounds"] },
  { kind: "url", key: "linkedin", label: "LinkedIn profile", ph: "https://linkedin.com/in/" },
];

export const BACKGROUND: Field[] = [
  { kind: "select", key: "edu", label: "Highest qualification", options: ["Class 12", "Undergraduate (pursuing)", "Undergraduate", "Postgraduate"] },
  { kind: "text", key: "college", label: "College / University" },
  { kind: "select", key: "exp", label: "Work experience", options: ["None (fresher)", "Less than 1 year", "1–2 years", "2–4 years", "4+ years"] },
  { kind: "text", key: "role", label: "Current or last role", ph: "Role, Company" },
];

export const DETAILS: Record<ScholarshipId, { fields: Field[]; proofTitle: string; proofNote: string; files: Field[]; anyFile?: boolean }> = {
  need: {
    fields: [
      { kind: "select", key: "n_income", label: "Annual household income", options: ["Below ₹3 lakh", "₹3–6 lakh", "₹6–10 lakh", "₹10–15 lakh", "Above ₹15 lakh"], required: true },
      { kind: "number", key: "n_earning", label: "Earning members in family", ph: "e.g. 1" },
      { kind: "number", key: "n_dependents", label: "Dependents in family", ph: "e.g. 3" },
      {
        kind: "select",
        key: "n_occupation",
        label: "Primary earner’s occupation",
        options: ["Salaried (private)", "Salaried (government)", "Self-employed / business", "Agriculture", "Daily wage", "Retired / pension", "Not employed"],
      },
      { kind: "chips", key: "n_fund", label: "How do you currently plan to fund the programme?", options: ["Family savings", "Education loan", "Personal savings", "Part-time work", "Other scholarships", "Not yet arranged"] },
      { kind: "text", key: "n_amount", label: "Scholarship amount you are requesting", ph: "₹", hint: "Be realistic; it is weighed against your documents", required: true },
      { kind: "text", key: "n_loan", label: "Existing loans or EMIs in the family", ph: "Amount and purpose, if any" },
      {
        kind: "area",
        key: "n_why",
        label: "Describe your financial situation",
        hint: "Explain the circumstances behind your request in your own words.",
        ph: "Include anything the documents do not show: medical costs, siblings in education, a recent change in income, etc.",
        required: true,
      },
    ],
    proofTitle: "Proof of financial need",
    proofNote: "Upload the documents that support your request. Self-attested copies are fine.",
    files: [
      { kind: "file", key: "n_itr", label: "Income proof", sub: "ITR for the last 2 years, Form 16, or salary slips", required: true },
      { kind: "file", key: "n_cert", label: "Income certificate", sub: "Issued by Tehsildar / competent authority" },
      { kind: "file", key: "n_bank", label: "Bank statements", sub: "Last 6 months, primary earner", required: true },
      { kind: "file", key: "n_other", label: "Other supporting documents", sub: "Loan papers, medical bills, property papers" },
    ],
  },
  builder: {
    fields: [
      { kind: "text", key: "b_name", label: "Startup name", required: true },
      { kind: "url", key: "b_site", label: "Website or product link", ph: "https://" },
      { kind: "select", key: "b_stage", label: "Stage", options: ["Idea", "Prototype / MVP", "Launched, pre-revenue", "Early revenue", "Growing revenue"], required: true },
      { kind: "date", key: "b_founded", label: "Started on" },
      { kind: "text", key: "b_role", label: "Your role", ph: "e.g. Founder, CEO" },
      { kind: "number", key: "b_team", label: "Team size", ph: "Including you" },
      { kind: "chips", key: "b_sector", label: "Sector", options: ["D2C / Consumer", "SaaS / B2B", "Fintech", "Edtech", "Marketplace", "Services / Agency", "Other"] },
      { kind: "text", key: "b_rev", label: "Monthly revenue", ph: "₹, last 3-month average" },
      { kind: "text", key: "b_users", label: "Customers or users", ph: "e.g. 1,200 paying customers" },
      { kind: "text", key: "b_raised", label: "Funding raised", ph: "₹ and from whom, or bootstrapped" },
      { kind: "select", key: "b_reg", label: "Is the venture registered?", options: ["Yes, Pvt Ltd / LLP", "Yes, sole proprietorship", "Not yet"] },
      { kind: "area", key: "b_what", label: "What are you building and for whom?", hint: "Problem, customer, and how you make money.", required: true },
      { kind: "area", key: "b_plan", label: "What will you build during your time at HiveSchool?", hint: "Milestones you are committing to over the programme." },
    ],
    proofTitle: "Proof of venture",
    proofNote: "Show us what exists today. Any one strong proof is better than many weak ones.",
    anyFile: true,
    files: [
      { kind: "file", key: "b_deck", label: "Pitch deck", sub: "PDF or PPT, up to 15 slides" },
      { kind: "file", key: "b_inc", label: "Registration proof", sub: "Incorporation certificate, GST or Udyam" },
      { kind: "file", key: "b_trac", label: "Traction proof", sub: "Revenue dashboard, invoices, analytics screenshots" },
      { kind: "file", key: "b_other", label: "Other material", sub: "Press, awards, product screenshots" },
    ],
  },
  beyond: {
    fields: [
      { kind: "text", key: "a_10", label: "Class 10 score", ph: "% or CGPA, board" },
      { kind: "text", key: "a_12", label: "Class 12 score", ph: "% or CGPA, board", required: true },
      { kind: "text", key: "a_ug", label: "Undergraduate score", ph: "% or CGPA, if applicable" },
      { kind: "text", key: "a_rank", label: "Rank or distinction", ph: "e.g. Top 5% of batch, gold medal" },
      {
        kind: "area",
        key: "a_ach",
        label: "Key achievements",
        hint: "Academic, professional, competitions, publications, leadership.",
        ph: "List your three strongest, with dates.",
        required: true,
      },
      { kind: "area", key: "a_work", label: "Work ethic in practice", hint: "One example of something you saw through when it got hard." },
      { kind: "chips", key: "a_beyond", label: "Beyond the classroom", options: ["Sports", "Debate / MUN", "Community work", "Content creation", "Freelancing", "Student leadership", "Research", "Arts"] },
    ],
    proofTitle: "Supporting documents",
    proofNote: "Combine several pages into one PDF where you can.",
    files: [
      { kind: "file", key: "a_marks", label: "Mark sheets and transcripts", sub: "Class 10, 12 and UG, in one PDF", required: true },
      { kind: "file", key: "a_cv", label: "Resume", sub: "One page, PDF", required: true },
      { kind: "file", key: "a_certs", label: "Certificates and awards", sub: "Combined PDF" },
      { kind: "file", key: "a_lor", label: "Letter of recommendation", sub: "From a teacher or manager (optional)" },
    ],
  },
};
