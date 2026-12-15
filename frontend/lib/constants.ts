import type { DocTypeConfig, DocumentType, ToneType } from "@/types";

export const DOC_TYPES: DocTypeConfig[] = [
  {
    id: "email",
    label: "Business Email",
    shortLabel: "Email",
    description: "Professional emails for any business purpose",
    icon: "email",
    accentColor: "#059669",
    gradientFrom: "#ECFDF5",
    gradientTo: "#D1FAE5",
  },
  {
    id: "cover_letter",
    label: "Cover Letter",
    shortLabel: "Cover Letter",
    description: "Job application letters that get interviews",
    icon: "cover_letter",
    accentColor: "#0D9488",
    gradientFrom: "#F0FDFA",
    gradientTo: "#CCFBF1",
  },
  {
    id: "leave_letter",
    label: "Leave Request",
    shortLabel: "Leave Letter",
    description: "Formal leave applications for any type of leave",
    icon: "leave_letter",
    accentColor: "#16A34A",
    gradientFrom: "#F0FDF4",
    gradientTo: "#DCFCE7",
  },
  {
    id: "resignation_letter",
    label: "Resignation Letter",
    shortLabel: "Resignation",
    description: "Exit gracefully and preserve relationships",
    icon: "resignation_letter",
    accentColor: "#047857",
    gradientFrom: "#ECFDF5",
    gradientTo: "#D1FAE5",
  },
  {
    id: "resume",
    label: "Resume / CV",
    shortLabel: "Resume",
    description: "Structured resume content optimized for ATS",
    icon: "resume",
    accentColor: "#10B981",
    gradientFrom: "#ECFDF5",
    gradientTo: "#D1FAE5",
  },
  {
    id: "custom",
    label: "Custom Document",
    shortLabel: "Custom",
    description: "Any formal document, tailored to your needs",
    icon: "custom",
    accentColor: "#059669",
    gradientFrom: "#F0FDF4",
    gradientTo: "#D1FAE5",
  },
  {
    id: "memo",
    label: "Internal Memo",
    shortLabel: "Memo",
    description: "Official internal communications for teams and staff",
    icon: "memo",
    accentColor: "#0F766E",
    gradientFrom: "#F0FDFA",
    gradientTo: "#CCFBF1",
  },
  {
    id: "proposal",
    label: "Business Proposal",
    shortLabel: "Proposal",
    description: "Persuasive proposals for clients and stakeholders",
    icon: "proposal",
    accentColor: "#059669",
    gradientFrom: "#ECFDF5",
    gradientTo: "#D1FAE5",
  },
  {
    id: "agreement",
    label: "Agreement / MOU",
    shortLabel: "Agreement",
    description: "Formal agreements, NDAs, and memoranda of understanding",
    icon: "agreement",
    accentColor: "#15803D",
    gradientFrom: "#F0FDF4",
    gradientTo: "#DCFCE7",
  },
  {
    id: "meeting_minutes",
    label: "Meeting Minutes",
    shortLabel: "Minutes",
    description: "Structured notes and action items from meetings",
    icon: "meeting_minutes",
    accentColor: "#0D9488",
    gradientFrom: "#F0FDFA",
    gradientTo: "#CCFBF1",
  },
  {
    id: "report",
    label: "Business Report",
    shortLabel: "Report",
    description: "Data-driven reports with findings and recommendations",
    icon: "report",
    accentColor: "#16A34A",
    gradientFrom: "#ECFDF5",
    gradientTo: "#DCFCE7",
  },
];

export const DOC_TYPE_MAP = Object.fromEntries(
  DOC_TYPES.map((d) => [d.id, d])
) as Record<DocumentType, DocTypeConfig>;

export const TONE_OPTIONS: { value: ToneType; label: string; hint: string }[] = [
  { value: "formal", label: "Formal", hint: "Structured and traditional" },
  { value: "professional", label: "Professional", hint: "Business-standard" },
  { value: "friendly", label: "Friendly", hint: "Warm yet professional" },
  { value: "assertive", label: "Assertive", hint: "Direct and confident" },
  { value: "empathetic", label: "Empathetic", hint: "Sensitive and understanding" },
];

export const LENGTH_OPTIONS = [
  { value: "short", label: "Short", hint: "3–5 sentences" },
  { value: "medium", label: "Medium", hint: "2–3 paragraphs" },
  { value: "long", label: "Long", hint: "4+ paragraphs" },
];

export const LEAVE_TYPE_OPTIONS = [
  "Annual Leave",
  "Sick Leave",
  "Emergency Leave",
  "Maternity Leave",
  "Paternity Leave",
  "Bereavement Leave",
  "Study Leave",
  "Unpaid Leave",
  "Compensatory Leave",
];
