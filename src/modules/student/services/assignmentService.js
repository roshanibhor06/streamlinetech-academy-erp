import { getData, sendData } from "./api";
import {
  assignments,
  onlineTests,
  marksAndFeedback,
} from "../data/mockData";
import {
  loadErpSyncState,
  submitStudentAssignmentToTrainer,
} from "../../../utils/erpSyncStore";
import {
  getExamPortalConfig,
  loadSyncedExamResults,
  saveSyncedExamResults,
} from "../config/examPortal";

function computeGrade(percent) {
  if (percent >= 90) return "A+";
  if (percent >= 80) return "A";
  if (percent >= 70) return "B+";
  if (percent >= 60) return "B";
  if (percent >= 50) return "C";
  return "D";
}

function findMatchingTest(tests, raw) {
  return tests.find(
    (t) =>
      (raw.testId && t.id === raw.testId) ||
      (raw.examCode && t.examCode === raw.examCode) ||
      (raw.title && t.title.toLowerCase() === String(raw.title).toLowerCase()),
  );
}

export function normalizeExamResult(raw, tests = onlineTests) {
  const matched = findMatchingTest(tests, raw || {});
  const maxMarks = Number(raw?.maxMarks ?? matched?.maxMarks ?? 100) || 100;
  const rawScore = raw?.score ?? raw?.marks;
  const score =
    rawScore !== null && rawScore !== undefined ? Number(rawScore) : null;
  const percent =
    score !== null && maxMarks ? Math.round((score / maxMarks) * 100) : 0;

  return {
    testId: raw?.testId || matched?.id || raw?.examCode || `ext-${Date.now()}`,
    examCode: raw?.examCode || matched?.examCode || raw?.testId || "EXM-EXT",
    title: raw?.title || matched?.title || "Online Examination",
    course: raw?.course || matched?.course || "Online Assessment",
    score,
    maxMarks,
    grade: raw?.grade || (score !== null ? computeGrade(percent) : "-"),
    resultStatus:
      raw?.resultStatus ||
      (score !== null ? "Result Declared" : "Awaiting Result"),
    declaredOn:
      raw?.declaredOn || raw?.date || new Date().toISOString().slice(0, 10),
    evaluatedBy: raw?.evaluatedBy || "Online Examination Portal",
    feedback:
      raw?.feedback ||
      (score !== null
        ? `Result declared on Online Examination Portal (${score}/${maxMarks}).`
        : "Submitted on Online Examination Portal. Result pending declaration."),
    source: "Online Examination Portal",
  };
}

export function mergeTestsWithSyncedResults(baseTests, syncedResults = []) {
  if (!syncedResults.length) return baseTests;
  return baseTests.map((t) => {
    const match = syncedResults.find(
      (r) =>
        (r.testId && r.testId === t.id) ||
        (r.examCode && r.examCode === t.examCode),
    );
    if (!match) return t;
    const declared = match.score !== null && match.score !== undefined;
    return {
      ...t,
      status: declared ? "Completed" : "Awaiting Result",
      resultStatus: match.resultStatus,
      score: match.score,
      declaredOn: match.declaredOn,
      evaluatedBy: match.evaluatedBy,
      feedback: match.feedback,
      resultSource: match.source,
    };
  });
}

export function mergeMarksWithSyncedResults(baseMarks, syncedResults = []) {
  const next = [...baseMarks];
  for (const res of syncedResults) {
    if (res.score === null || res.score === undefined) continue;
    const entry = {
      id: `exam-${res.examCode || res.testId}`,
      testId: res.testId,
      examCode: res.examCode,
      title: res.title,
      type: "Test",
      course: res.course,
      marks: res.score,
      maxMarks: res.maxMarks,
      grade: res.grade,
      feedback: res.feedback,
      evaluatedBy: res.evaluatedBy,
      date: res.declaredOn,
      source: res.source || "Online Examination Portal",
    };
    const idx = next.findIndex(
      (m) =>
        (m.testId && m.testId === entry.testId) ||
        (m.examCode && m.examCode === entry.examCode) ||
        (m.type === "Test" &&
          m.title.toLowerCase() === entry.title.toLowerCase()),
    );
    if (idx >= 0) {
      next[idx] = { ...next[idx], ...entry, id: next[idx].id };
    } else {
      next.unshift(entry);
    }
  }
  return next;
}

export function recordDeclaredExamResult(
  studentId,
  rawPayload,
  currentTests = onlineTests,
) {
  const normalized = normalizeExamResult(rawPayload, currentTests);
  const existing = loadSyncedExamResults(studentId);
  const filtered = existing.filter(
    (r) => r.testId !== normalized.testId && r.examCode !== normalized.examCode,
  );
  const updated = [normalized, ...filtered];
  saveSyncedExamResults(studentId, updated);
  return { normalized, allSynced: updated };
}

export async function syncDeclaredExamResults(
  studentId,
  currentTests = onlineTests,
) {
  const { apiUrl, isApiConfigured } = getExamPortalConfig();
  const cached = loadSyncedExamResults(studentId);

  if (!isApiConfigured) {
    return {
      source: "portal_under_development",
      syncedAt: new Date().toISOString(),
      results: cached,
      message:
        "Examination Portal API URL is not configured yet (under development).",
    };
  }

  const endpoint = `${apiUrl}/results?studentId=${encodeURIComponent(studentId || "")}`;
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Examination API returned HTTP ${response.status}`);
  }
  const payload = await response.json();
  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.results)
      ? payload.results
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  const normalizedList = rawList.map((item) =>
    normalizeExamResult(item, currentTests),
  );
  const merged = [...normalizedList];
  for (const old of cached) {
    if (
      !merged.some(
        (r) => r.testId === old.testId || r.examCode === old.examCode,
      )
    ) {
      merged.push(old);
    }
  }
  saveSyncedExamResults(studentId, merged);

  return {
    source: "live_api",
    syncedAt: new Date().toISOString(),
    results: merged,
    message: `Synced ${normalizedList.length} result${normalizedList.length === 1 ? "" : "s"} from Examination Portal.`,
  };
}

export function mergeMarksWithVerifiedSubmissions(baseMarks, submissions = []) {
  const next = [...baseMarks];
  for (const sub of submissions) {
    if (
      sub.status !== "Verified" ||
      sub.marks === null ||
      sub.marks === undefined
    ) {
      continue;
    }
    const maxMarks = Number(sub.maxMarks) || 50;
    const score = Number(sub.marks);
    const percent = maxMarks ? Math.round((score / maxMarks) * 100) : 0;
    const entry = {
      id: `sub-mark-${sub.id}`,
      assignmentId: sub.assignmentId,
      title: sub.assignmentTitle,
      type: "Assignment",
      course: sub.course,
      marks: score,
      maxMarks,
      grade: computeGrade(percent),
      feedback: sub.feedback || "Verified by trainer.",
      evaluatedBy: sub.verifiedBy || "Trainer / Mentor",
      date: sub.verifiedOn || sub.submittedOn,
      source: "Trainer Verification",
    };

    const idx = next.findIndex(
      (m) =>
        (m.assignmentId && m.assignmentId === entry.assignmentId) ||
        (m.type === "Assignment" &&
          m.title.toLowerCase() === entry.title.toLowerCase()),
    );
    if (idx >= 0) {
      next[idx] = { ...next[idx], ...entry, id: next[idx].id };
    } else {
      next.unshift(entry);
    }
  }
  return next;
}

export function getSyncedTrainerAssignments() {
  const state = loadErpSyncState();
  const list = state.trainerAssignments || [];
  return list
    .filter((a) => a.status !== "Closed" && a.status !== "Inactive")
    .map((a) => ({ ...a }));
}

export function getSyncedStudentSubmissions(
  studentId = "STL-2026-0142",
  studentName = "",
) {
  const state = loadErpSyncState();
  const list = state.assignmentSubmissions || [];
  return list
    .filter(
      (sub) =>
        sub.studentId === studentId ||
        (studentName &&
          sub.studentName &&
          sub.studentName.toLowerCase() === studentName.toLowerCase()),
    )
    .map((s) => ({ ...s }))
    .sort((a, b) => (b.submittedOn || "").localeCompare(a.submittedOn || ""));
}

export const getAssignments = () => {
  const synced = getSyncedTrainerAssignments();
  return getData("/assignments", synced.length ? synced : assignments);
};

export const submitAssignment = async (id, formData) => {
  const saved = submitStudentAssignmentToTrainer({
    assignmentId: id,
    ...formData,
  });
  await sendData("post", `/assignments/${id}/submission`, formData, saved);
  return saved;
};

export const getOnlineTests = async (studentId = "STL-2026-0142") => {
  const base = await getData("/tests", onlineTests);
  const synced = loadSyncedExamResults(studentId);
  return mergeTestsWithSyncedResults(base, synced);
};

export const getMarksAndFeedback = async (
  studentId = "STL-2026-0142",
  studentName = "",
) => {
  const base = await getData("/marks", marksAndFeedback);
  const synced = loadSyncedExamResults(studentId);
  const withExams = mergeMarksWithSyncedResults(base, synced);
  const studentSubs = getSyncedStudentSubmissions(studentId, studentName);
  return mergeMarksWithVerifiedSubmissions(withExams, studentSubs);
};
