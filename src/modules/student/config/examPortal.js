// Configuration and integration helpers for the separate Online Examination Portal.
// When the examination website finishes development, set VITE_EXAM_URL and
// VITE_EXAM_API_URL in the environment (or configure them in the Online Tests UI).

const STORAGE_KEYS = {
  portalUrl: "skillbridge.student.examPortalUrl",
  apiUrl: "skillbridge.student.examApiUrl",
  syncedResults: "skillbridge.student.syncedExamResults",
};

const ENV_EXAM_URL = (import.meta.env.VITE_EXAM_URL || "").trim();
const ENV_EXAM_API_URL = (import.meta.env.VITE_EXAM_API_URL || "").trim();

function safeReadStorage(key) {
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function safeWriteStorage(key, value) {
  try {
    if (!value) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function normalizeHttpUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("URL must start with http:// or https://");
  }
  return parsed.toString().replace(/\/+$/, "");
}

export function getExamPortalConfig() {
  const storedPortal = safeReadStorage(STORAGE_KEYS.portalUrl).trim();
  const storedApi = safeReadStorage(STORAGE_KEYS.apiUrl).trim();

  const portalUrl = (storedPortal || ENV_EXAM_URL).replace(/\/+$/, "");
  const apiUrl = (storedApi || ENV_EXAM_API_URL).replace(/\/+$/, "");

  return {
    portalUrl,
    apiUrl,
    envPortalUrl: ENV_EXAM_URL,
    envApiUrl: ENV_EXAM_API_URL,
    isPortalConfigured: Boolean(portalUrl),
    isApiConfigured: Boolean(apiUrl),
    source: storedPortal || storedApi ? "custom" : ENV_EXAM_URL ? "env" : "none",
  };
}

export function saveExamPortalConfig({ portalUrl = "", apiUrl = "" }) {
  const cleanPortal = portalUrl ? normalizeHttpUrl(portalUrl) : "";
  const cleanApi = apiUrl ? normalizeHttpUrl(apiUrl) : "";
  safeWriteStorage(STORAGE_KEYS.portalUrl, cleanPortal);
  safeWriteStorage(STORAGE_KEYS.apiUrl, cleanApi);
  return getExamPortalConfig();
}

export function resetExamPortalConfig() {
  safeWriteStorage(STORAGE_KEYS.portalUrl, "");
  safeWriteStorage(STORAGE_KEYS.apiUrl, "");
  return getExamPortalConfig();
}

export function getExamPortalOrigin() {
  const { portalUrl } = getExamPortalConfig();
  if (!portalUrl) return "";
  try {
    return new URL(portalUrl).origin;
  } catch {
    return "";
  }
}

export function buildExamLaunchUrl(test, student) {
  const { portalUrl } = getExamPortalConfig();
  const baseUrl = portalUrl || "https://exam-portal.example.pending";
  const url = new URL(baseUrl);
  const returnUrl =
    typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";

  url.searchParams.set("examCode", test.examCode || test.id);
  url.searchParams.set("testId", test.id);
  url.searchParams.set("title", test.title);
  url.searchParams.set("course", test.course);
  url.searchParams.set("duration", String(test.duration));
  url.searchParams.set("maxMarks", String(test.maxMarks));
  if (student?.id) url.searchParams.set("studentId", student.id);
  if (student?.name) url.searchParams.set("studentName", student.name);
  if (student?.batch) url.searchParams.set("batch", student.batch);
  if (returnUrl) url.searchParams.set("returnUrl", returnUrl);

  return url.toString();
}

export function loadSyncedExamResults(studentId = "default") {
  try {
    const raw = safeReadStorage(`${STORAGE_KEYS.syncedResults}.${studentId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSyncedExamResults(studentId = "default", results = []) {
  try {
    safeWriteStorage(
      `${STORAGE_KEYS.syncedResults}.${studentId}`,
      JSON.stringify(results),
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearSyncedExamResults(studentId = "default") {
  safeWriteStorage(`${STORAGE_KEYS.syncedResults}.${studentId}`, "");
}
