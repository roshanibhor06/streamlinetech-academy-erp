export const ENTRY_TYPES = [
  "Development",
  "Learning",
  "Meeting",
  "Testing",
  "Documentation",
  "Other",
];
export const EVIDENCE_TYPES = ["Screenshot", "Document", "Link", "Other"];

const pad = (n) => String(n).padStart(2, "0");

// Monday of the week that contains the given date (YYYY-MM-DD)
export function weekStart(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

// The mentor's recorded hours plus hours from entries you add in this session.
export function totalHours(internship, diary) {
  return (
    internship.hoursCompleted +
    diary.filter((e) => e.added).reduce((sum, e) => sum + Number(e.hours), 0)
  );
}

// Completion checklist calculated from the real data.
export function buildChecklist({ internship, diary, evidence, finalReport }) {
  const hours = totalHours(internship, diary);
  const notVerified = diary.filter((e) => e.status !== "Verified").length;

  const diaryWeeks = [...new Set(diary.map((e) => weekStart(e.date)))];
  const evidenceWeeks = new Set(evidence.map((e) => weekStart(e.linkedEntry)));
  const missingWeeks = diaryWeeks.filter((w) => !evidenceWeeks.has(w)).length;

  return [
    {
      id: "hours",
      label: `Minimum ${internship.hoursRequired} hours completed`,
      detail: `${hours} of ${internship.hoursRequired} hours`,
      ok: hours >= internship.hoursRequired,
    },
    {
      id: "verified",
      label: "All diary entries verified by mentor",
      detail: notVerified
        ? `${notVerified} entries not verified yet`
        : "All verified",
      ok: diary.length > 0 && notVerified === 0,
    },
    {
      id: "evidence",
      label: "Evidence uploaded for each week",
      detail: missingWeeks
        ? `${missingWeeks} week(s) without evidence`
        : "Every week has evidence",
      ok: diaryWeeks.length > 0 && missingWeeks === 0,
    },
    {
      id: "report",
      label: "Final internship report submitted",
      detail: finalReport ? finalReport.name : "Not submitted",
      ok: !!finalReport,
    },
    {
      id: "mentor",
      label: "Mentor final evaluation received",
      detail: "Given by your mentor at the end of the internship",
      ok: false,
    },
  ];
}
