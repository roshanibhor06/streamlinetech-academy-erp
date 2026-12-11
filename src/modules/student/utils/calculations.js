// Shared calculations used by several pages.

export function summarizeAttendance(records) {
  const counts = { Present: 0, Absent: 0, Late: 0, Leave: 0 };
  records.forEach((r) => {
    if (counts[r.status] !== undefined) counts[r.status] += 1;
  });
  const total = records.length;
  const attended = counts.Present + counts.Late;
  const percentage = total ? Math.round((attended / total) * 100) : 0;
  return { total, ...counts, attended, percentage };
}

// Shows how complete the admission record is. The academy fills these details,
// so "missing" items are for the admissions office to add, not the student.
export function calculateProfileCompletion(student, education) {
  const checks = [
    [
      "Personal information",
      !!(
        student.firstName &&
        student.lastName &&
        student.dob &&
        student.gender
      ),
    ],
    [
      "Contact information",
      !!(student.email && student.phone && student.address),
    ],
    ["Guardian details", !!(student.guardianName && student.guardianPhone)],
    ["Profile photo", !!student.photoUrl],
    ["Educational details", education.length > 0],
    ["GitHub profile", !!student.github],
  ];
  const done = checks.filter((c) => c[1]).length;
  return {
    percentage: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c[1]).map((c) => c[0]),
  };
}
