// DEMONSTRATION DATA ONLY.
// Records are generated for weekdays from October 2026 up to 4 December 2026.

const LAST_DAY = "2026-12-04";
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n) => String(n).padStart(2, "0");

export const holidays = [
  { date: "2026-10-02", name: "Gandhi Jayanti" },
  { date: "2026-10-20", name: "Dussehra" },
  { date: "2026-12-25", name: "Christmas" },
];

function buildRecords() {
  const records = [];
  const holidayDates = holidays.map((h) => h.date);
  let index = 0;

  [
    [2026, 9],
    [2026, 10],
    [2026, 11],
  ].forEach(([year, month]) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d += 1) {
      const date = new Date(year, month, d);
      const dow = date.getDay();
      const iso = `${year}-${pad(month + 1)}-${pad(d)}`;

      if (dow === 0 || dow === 6) continue;
      if (holidayDates.includes(iso)) continue;
      if (iso > LAST_DAY) continue;

      index += 1;
      let status = "Present";
      let checkIn = "09:24";
      let checkOut = "16:35";
      let remarks = "";

      if (index % 19 === 0) {
        status = "Absent";
        checkIn = "-";
        checkOut = "-";
        remarks = "No intimation";
      } else if (index % 13 === 0) {
        status = "Leave";
        checkIn = "-";
        checkOut = "-";
        remarks = "Approved leave";
      } else if (index % 7 === 0) {
        status = "Late";
        checkIn = "10:02";
        remarks = "Arrived after grace time";
      }

      records.push({
        id: `att-${iso}`,
        date: iso,
        day: DAY_NAMES[dow],
        status,
        checkIn,
        checkOut,
        remarks,
      });
    }
  });

  return records;
}

export const attendanceRecords = buildRecords();

export const leaveRequests = [
  {
    id: 1,
    type: "Medical",
    fromDate: "2026-11-12",
    toDate: "2026-11-13",
    days: 2,
    reason: "Fever and doctor advised rest.",
    status: "Approved",
    appliedOn: "2026-11-11",
    approver: "Kavita Rao",
  },
  {
    id: 2,
    type: "Personal",
    fromDate: "2026-10-09",
    toDate: "2026-10-09",
    days: 1,
    reason: "Family function.",
    status: "Approved",
    appliedOn: "2026-10-06",
    approver: "Kavita Rao",
  },
  {
    id: 3,
    type: "Personal",
    fromDate: "2026-12-14",
    toDate: "2026-12-15",
    days: 2,
    reason: "Cousin's wedding out of town.",
    status: "Pending",
    appliedOn: "2026-12-03",
    approver: "Kavita Rao",
  },
  {
    id: 4,
    type: "Other",
    fromDate: "2026-09-28",
    toDate: "2026-09-28",
    days: 1,
    reason: "Passport appointment.",
    status: "Rejected",
    appliedOn: "2026-09-27",
    approver: "Kavita Rao",
  },
];

export const leaveTypes = ["Medical", "Personal", "Emergency", "Other"];
