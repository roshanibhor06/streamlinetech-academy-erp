import { getData, sendData } from "./api";
import {
  codingChallenges,
  initialCodingSubmissions,
  codingStreakBaseline,
} from "../data/codingChallenges.mock";
import {
  aptitudeChallenges,
  interviewChallenges,
  initialAptitudeSubmissions,
  initialInterviewSubmissions,
} from "../data/arenaExtraChallenges.mock";
import {
  trainers,
  enrolledCourses,
  enrolledBatches,
} from "../data/courses.mock";
import {
  projects as seedProjects,
  teamMembers as seedTeamMembers,
  projectTasks as seedProjectTasks,
  commits as seedCommits,
  pullRequests as seedPullRequests,
  projectDocuments as seedProjectDocuments,
} from "../data/projects.mock";
import { computeContributions, roleOf } from "../utils/projectHelpers";
import { currentStudent } from "../data/student.mock";
import { emitErpSync } from "../../../utils/erpSyncStore";

const SECTION_SOURCES = {
  coding: {
    endpoint: "/coding-challenges",
    data: codingChallenges,
    initialSubmissions: initialCodingSubmissions,
  },
  aptitude: {
    endpoint: "/aptitude-challenges",
    data: aptitudeChallenges,
    initialSubmissions: initialAptitudeSubmissions,
  },
  interview: {
    endpoint: "/interview-challenges",
    data: interviewChallenges,
    initialSubmissions: initialInterviewSubmissions,
  },
};

const CODE_RUNNER_URL = (import.meta.env.VITE_CODE_RUNNER_URL || "").trim();
const AI_ASSISTANT_URL = (import.meta.env.VITE_AI_ASSISTANT_URL || "").trim();

const STORAGE_PREFIX = "skillbridge.student.codingArena";
export const PROJECT_SYNC_STORAGE_PREFIX = "skillbridge.student.projects";

export function getSavedProjectSnapshot(studentId = currentStudent.id) {
  const saved = readStorage(`${PROJECT_SYNC_STORAGE_PREFIX}.${studentId}`, null);
  return {
    projects: saved?.projects || seedProjects,
    members: saved?.members || seedTeamMembers,
    tasks: saved?.tasks || seedProjectTasks,
    commits: saved?.commits || seedCommits,
    pullRequests: saved?.pullRequests || seedPullRequests,
    docs: saved?.docs || seedProjectDocuments,
  };
}

export function saveProjectSnapshot(studentId = currentStudent.id, snapshot) {
  writeStorage(`${PROJECT_SYNC_STORAGE_PREFIX}.${studentId}`, snapshot);
  emitErpSync();
}

const SOFT_SKILL_KEYWORDS = [
  {
    name: "Communication",
    topics: ["HR Introduction", "Career & Motivation", "HR Readiness"],
    terms: ["explain", "communicat", "present", "summar", "discuss", "update", "clear", "role", "pitch", "goal"],
  },
  {
    name: "Teamwork",
    topics: ["Teamwork & Conflict", "HR Introduction"],
    terms: ["team", "collaborat", "peer", "lead", "together", "review", "sprint", "help", "partner", "coord"],
  },
  {
    name: "Problem Solving",
    topics: ["Teamwork & Conflict", "HR Readiness"],
    terms: ["debug", "isolat", "reproduc", "root cause", "priorit", "break", "triage", "solv", "fix", "test"],
  },
  {
    name: "Adaptability & Resilience",
    topics: ["Self-Awareness", "Resilience & Growth", "HR Readiness"],
    terms: ["feedback", "mistake", "learned", "improv", "checklist", "calm", "flexib", "adapt", "buffer", "habit"],
  },
  {
    name: "Leadership & Ownership",
    topics: ["Teamwork & Conflict", "Resilience & Growth", "Career & Motivation"],
    terms: ["own", "responsib", "led", "initiat", "impact", "deliver", "mentor", "drive", "accountab"],
  },
];

export function identifySoftSkillsFromAnswer(answerText = "", challenge = null) {
  const lower = String(answerText || "").trim().toLowerCase();
  const words = lower ? lower.split(/\s+/).length : 0;
  const detected = [];

  SOFT_SKILL_KEYWORDS.forEach((rule) => {
    const topicMatch = challenge && rule.topics.includes(challenge.topic);
    const termHits = rule.terms.filter((t) => lower.includes(t)).length;
    if ((words >= 8 && termHits >= 1) || (topicMatch && words >= 12) || termHits >= 2) {
      detected.push(rule.name);
    }
  });

  if (detected.length === 0 && words >= 12 && challenge?.languages?.includes("HR Round")) {
    detected.push("Communication");
  }
  return detected;
}

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function isStudentVisibleChallenge(challenge) {
  if (!challenge) return false;
  if (challenge.publishStatus !== "Published") return false;
  if (challenge.aiGenerated && !challenge.trainerApproved) return false;
  return true;
}

export function enrichChallengeWithAcademyContext(challenge) {
  const trainer = trainers.find((t) => t.id === challenge.trainerId);
  const course = enrolledCourses.find((c) => c.id === challenge.courseId);
  const batch = enrolledBatches.find((b) => b.code === challenge.batchCode);

  return {
    ...challenge,
    trainerName: trainer ? trainer.name : "Academy Trainer",
    trainerDesignation: trainer ? trainer.designation : "",
    courseName: course ? course.name : currentStudent.course,
    courseCode: course ? course.code : "",
    batchName: batch ? batch.name : challenge.batchCode || currentStudent.batch,
  };
}

export async function getPublishedChallengesBySection(
  section = "coding",
  studentId = currentStudent.id,
) {
  const cfg = SECTION_SOURCES[section] || SECTION_SOURCES.coding;
  const raw = await getData(cfg.endpoint, cfg.data);
  const savedStatuses = readStorage(
    `${STORAGE_PREFIX}.status.${section}.${studentId}`,
    {},
  );

  return raw
    .filter(isStudentVisibleChallenge)
    .map(enrichChallengeWithAcademyContext)
    .map((c) => ({
      ...c,
      status: savedStatuses[c.id]?.status || c.initialStatus || "Not Started",
      lastAttemptDate:
        savedStatuses[c.id]?.lastAttemptDate ?? c.lastAttemptDate ?? null,
      completedNow: Boolean(savedStatuses[c.id]?.completedNow),
    }));
}

export const getPublishedCodingChallenges = (studentId = currentStudent.id) =>
  getPublishedChallengesBySection("coding", studentId);

export function getSavedSubmissionsBySection(
  section = "coding",
  studentId = currentStudent.id,
) {
  const cfg = SECTION_SOURCES[section] || SECTION_SOURCES.coding;
  return readStorage(
    `${STORAGE_PREFIX}.submissions.${section}.${studentId}`,
    cfg.initialSubmissions,
  );
}

export const getSavedCodingSubmissions = (studentId = currentStudent.id) =>
  getSavedSubmissionsBySection("coding", studentId);

export function saveSectionSubmission(
  section,
  studentId,
  entry,
  challengeStatus,
) {
  const list = getSavedSubmissionsBySection(section, studentId);
  const updatedList = [entry, ...list];
  writeStorage(
    `${STORAGE_PREFIX}.submissions.${section}.${studentId}`,
    updatedList,
  );

  const statuses = readStorage(
    `${STORAGE_PREFIX}.status.${section}.${studentId}`,
    {},
  );
  const prev = statuses[entry.challengeId];
  const alreadySolved = prev?.status === "Solved";
  const nextStatus =
    alreadySolved || challengeStatus === "Solved" ? "Solved" : "Attempted";

  statuses[entry.challengeId] = {
    status: nextStatus,
    lastAttemptDate: entry.timestamp.slice(0, 10),
    completedNow:
      prev?.completedNow ||
      (entry.verdict === "Accepted" && !alreadySolved),
  };
  writeStorage(`${STORAGE_PREFIX}.status.${section}.${studentId}`, statuses);
  emitErpSync();
  return { submissions: updatedList, nextStatus };
}

export const saveCodingSubmission = (studentId, entry, challengeStatus) =>
  saveSectionSubmission("coding", studentId, entry, challengeStatus);

export function loadDraftCode(studentId, challengeId, language, fallback) {
  const drafts = readStorage(`${STORAGE_PREFIX}.drafts.${studentId}`, {});
  const key = `${challengeId}:${language}`;
  return key in drafts ? drafts[key] : fallback;
}

export function saveDraftCode(studentId, challengeId, language, code) {
  const drafts = readStorage(`${STORAGE_PREFIX}.drafts.${studentId}`, {});
  drafts[`${challengeId}:${language}`] = code;
  writeStorage(`${STORAGE_PREFIX}.drafts.${studentId}`, drafts);
}

export function getCodingStreak(submissions = []) {
  const solvedDays = new Set(
    submissions
      .filter((s) => s.verdict === "Accepted" && s.timestamp)
      .map((s) => s.timestamp.slice(0, 10)),
  );
  return Math.max(codingStreakBaseline, solvedDays.size + 3);
}

function formatValue(val) {
  if (val === undefined) return "undefined";
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return (
      ka.length === kb.length &&
      ka.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]))
    );
  }
  return false;
}

function hasBalancedDelimiters(code) {
  const stack = [];
  const pairs = { ")": "(", "}": "{", "]": "[" };
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === "\\" && (inSingle || inDouble)) {
      i++;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;

    if (ch === "(" || ch === "{" || ch === "[") {
      stack.push(ch);
    } else if (pairs[ch]) {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return !inSingle && !inDouble && stack.length === 0;
}

function evaluateJavascriptLocally(challenge, code, cases) {
  const trimmed = String(code || "").trim();
  if (!trimmed) {
    return {
      status: "Compilation Error",
      error: "SyntaxError: Editor is empty. Implement the requested function.",
      consoleOutput: "",
      results: [],
    };
  }

  let fn;
  try {
    const factory = new Function(
      `${trimmed}\nreturn typeof ${challenge.entryFn} === "function" ? ${challenge.entryFn} : null;`,
    );
    fn = factory();
  } catch (err) {
    return {
      status: "Compilation Error",
      error: `${err.name}: ${err.message}`,
      consoleOutput: "",
      results: [],
    };
  }

  if (typeof fn !== "function") {
    return {
      status: "Compilation Error",
      error: `ReferenceError: Expected function '${challenge.entryFn}' to be defined.`,
      consoleOutput: "",
      results: [],
    };
  }

  const results = [];
  let runtimeErr = "";

  for (let i = 0; i < cases.length; i++) {
    const tc = cases[i];
    const argsClone = tc.args.map((arg) =>
      typeof arg === "object" && arg !== null ? structuredClone(arg) : arg,
    );
    try {
      const actual = fn(...argsClone);
      const passed = deepEqual(actual, tc.expectedValue);
      results.push({
        caseNumber: i + 1,
        input: tc.input,
        expected: tc.expected,
        actual: formatValue(actual),
        passed,
        runtimeMs: Math.floor(Math.random() * 6) + 2,
      });
    } catch (err) {
      runtimeErr = `${err.name}: ${err.message}`;
      results.push({
        caseNumber: i + 1,
        input: tc.input,
        expected: tc.expected,
        actual: runtimeErr,
        passed: false,
        runtimeMs: 0,
      });
    }
  }

  if (runtimeErr) {
    return {
      status: "Runtime Error",
      error: runtimeErr,
      consoleOutput: "",
      results,
    };
  }

  const allPassed = results.every((r) => r.passed);
  return {
    status: allPassed ? "Accepted" : "Wrong Answer",
    error: allPassed
      ? ""
      : "One or more test cases did not match the expected output.",
    consoleOutput: allPassed
      ? `Executed ${results.length}/${results.length} test cases successfully.`
      : "",
    results,
  };
}

function isNonJsImplementationValid(challenge, language, code) {
  const s = code.toLowerCase();
  if (language === "SQL") {
    return (
      s.includes("select") &&
      s.includes("from") &&
      s.includes("group by") &&
      s.includes("having") &&
      s.includes("order by")
    );
  }

  switch (challenge.id) {
    case "cc1":
      return s.includes("% 2") && s.includes("total");
    case "cc2":
      return (
        (s.includes("isalnum") || s.includes("replaceall")) &&
        s.includes("lower")
      );
    case "cc3":
      return (
        !s.includes("pass") &&
        (s.includes("target -") || s.includes("target-")) &&
        s.includes("return")
      );
    case "cc4":
      return (
        !s.includes("return false;") &&
        s.includes("stack") &&
        (s.includes("pop") || s.includes("push")) &&
        s.includes("return")
      );
    case "cc6":
      return (
        (s.includes("last_seen") || s.includes("lastseen")) &&
        (s.includes("max(") || s.includes("math.max"))
      );
    case "cc7":
      return (
        s.includes("dp[") &&
        (s.includes("min(") || s.includes("math.min")) &&
        s.includes("for")
      );
    default:
      return s.includes("return");
  }
}

function evaluateNonJsLocally(challenge, language, code, cases) {
  const trimmed = String(code || "").trim();
  if (!trimmed) {
    return {
      status: "Compilation Error",
      error: `${language} syntax error: Editor cannot be empty.`,
      consoleOutput: "",
      results: [],
    };
  }

  if (!hasBalancedDelimiters(trimmed)) {
    return {
      status: "Compilation Error",
      error: `${language} syntax error: Unmatched parentheses, brackets, or quotes.`,
      consoleOutput: "",
      results: [],
    };
  }

  if (language === "Python") {
    const missingColon = trimmed
      .split("\n")
      .some((line) =>
        /^\s*(def|if|elif|else|for|while)\b[^#\n]*[^:\s]$/.test(line.trimEnd()),
      );
    if (missingColon) {
      return {
        status: "Compilation Error",
        error: "SyntaxError: expected ':' after compound statement header.",
        consoleOutput: "",
        results: [],
      };
    }
  }

  if (language === "Java" && !/\bclass\s+\w+/.test(trimmed)) {
    return {
      status: "Compilation Error",
      error: "Compilation Error: Expected a Solution class definition.",
      consoleOutput: "",
      results: [],
    };
  }

  if (/\/\s*0(?![.\d])/.test(trimmed)) {
    return {
      status: "Runtime Error",
      error:
        language === "Python"
          ? "ZeroDivisionError: division by zero"
          : "ArithmeticException: / by zero",
      consoleOutput: "",
      results: cases.map((tc, i) => ({
        caseNumber: i + 1,
        input: tc.input,
        expected: tc.expected,
        actual: "Runtime Exception",
        passed: false,
        runtimeMs: 0,
      })),
    };
  }

  const valid = isNonJsImplementationValid(challenge, language, trimmed);
  const results = cases.map((tc, i) => ({
    caseNumber: i + 1,
    input: tc.input,
    expected: tc.expected,
    actual: valid
      ? tc.expected
      : i === 0 && language === "Python" && challenge.id === "cc3"
        ? "None"
        : "Incorrect output (incomplete logic)",
    passed: valid,
    runtimeMs: valid ? Math.floor(Math.random() * 14) + 5 : 4,
  }));

  return {
    status: valid ? "Accepted" : "Wrong Answer",
    error: valid
      ? ""
      : "Output mismatch. Complete the core logic and handle edge cases.",
    consoleOutput: valid
      ? `${language} runner (demo sandbox): ${results.length}/${results.length} test cases passed.`
      : "",
    results,
  };
}

export async function executeChallengeCode({
  challenge,
  language,
  code,
  mode = "run", // "run" (sampleCases) | "submit" (sample + hidden)
  studentId = currentStudent.id,
}) {
  const cases =
    mode === "submit"
      ? [...(challenge.sampleCases || []), ...(challenge.hiddenCases || [])]
      : [...(challenge.sampleCases || [])];

  if (CODE_RUNNER_URL) {
    const res = await fetch(`${CODE_RUNNER_URL}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challengeId: challenge.id,
        studentId,
        language,
        code,
        mode,
        testCases: cases,
      }),
    });
    if (!res.ok) {
      throw new Error(`Code runner error: HTTP ${res.status}`);
    }
    return res.json();
  }

  const result =
    language === "JavaScript"
      ? evaluateJavascriptLocally(challenge, code, cases)
      : evaluateNonJsLocally(challenge, language, code, cases);

  if (mode === "submit") {
    await sendData("post", `/coding-challenges/${challenge.id}/submit`, {
      studentId,
      language,
      verdict: result.status,
    });
  }

  return result;
}

export async function evaluateAptitudeChallenge({
  challenge,
  answers = {},
  mode = "submit",
  studentId = currentStudent.id,
}) {
  const questions = challenge.questions || [];
  const results = questions.map((q, idx) => {
    const chosen = answers[q.id];
    const passed = chosen === q.answer;
    return {
      caseNumber: idx + 1,
      questionId: q.id,
      text: q.text,
      passed,
      answered: chosen !== undefined,
      explanation: q.explanation,
    };
  });

  const correct = results.filter((r) => r.passed).length;
  const total = results.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const threshold = challenge.passPercent ?? 60;
  const status = percent >= threshold ? "Accepted" : "Wrong Answer";

  if (mode === "submit") {
    await sendData("post", `/aptitude-challenges/${challenge.id}/submit`, {
      studentId,
      correct,
      total,
      percent,
      verdict: status,
    });
  }

  return { status, correct, total, percent, threshold, results };
}

export async function evaluateInterviewAnswer({
  challenge,
  answer = "",
  mode = "submit",
  studentId = currentStudent.id,
}) {
  const clean = String(answer || "").trim();
  const lower = clean.toLowerCase();
  const words = clean ? clean.split(/\s+/).length : 0;
  const keywords = challenge.keywords || [];

  const results = keywords.map((kw, idx) => {
    const passed = kw.terms.some((t) => lower.includes(t));
    return {
      caseNumber: idx + 1,
      label: kw.label,
      passed,
    };
  });

  const covered = results.filter((r) => r.passed).length;
  const total = results.length;
  const coveragePct = total ? Math.round((covered / total) * 100) : 0;
  const hasMinDepth = words >= 12;
  const status = hasMinDepth && coveragePct >= 60 ? "Accepted" : "Wrong Answer";

  let aiSummary = "";
  if (!hasMinDepth) {
    aiSummary =
      "Your draft is a bit short for a real interview. Expand your answer to 3–5 clear sentences with an example.";
  } else if (status === "Accepted") {
    aiSummary = `Strong response (${covered}/${total} key points covered). Practice speaking this out loud in 45–60 seconds and prepare for the follow-up question.`;
  } else {
    const missing = results
      .filter((r) => !r.passed)
      .map((r) => r.label)
      .join("; ");
    aiSummary = `Good start, but interviewers also look for: ${missing}. Add those points and click Get AI Feedback again.`;
  }

  const identifiedSoftSkills = challenge?.languages?.includes("HR Round")
    ? identifySoftSkillsFromAnswer(clean, challenge)
    : [];

  if (mode === "submit") {
    await sendData("post", `/interview-challenges/${challenge.id}/submit`, {
      studentId,
      words,
      covered,
      total,
      verdict: status,
      identifiedSoftSkills,
    });
  }

  return {
    status,
    words,
    covered,
    total,
    percent: coveragePct,
    aiSummary,
    results,
    identifiedSoftSkills,
  };
}

export async function askInterviewCoach({
  challenge,
  answer = "",
  lastReview = null,
  prompt = "",
  hintStep = 0,
}) {
  const q = String(prompt || "").toLowerCase();
  const hints = challenge.hints || [];

  if (q.includes("sample") || q.includes("full answer")) {
    return (
      "Try drafting your own response first—talking through the points builds interview confidence. " +
      `Focus on covering: ${(challenge.constraints || []).join("; ") || hints[0]}.`
    );
  }

  if (q.includes("follow")) {
    return challenge.followUp
      ? `Follow-up question an interviewer might ask next: "${challenge.followUp}"`
      : "Try explaining one edge case or trade-off related to your answer.";
  }

  if (q.includes("review") || q.includes("feedback") || q.includes("improv") || q.includes("mistake")) {
    if (!answer.trim()) {
      return "Write a quick draft answer in the editor first, then click Get AI Feedback or ask me to review it.";
    }
    if (lastReview) {
      return lastReview.aiSummary;
    }
    return `For "${challenge.title}", aim to clearly address: ${(challenge.constraints || []).join(", ")}. Click Get AI Feedback for a point-by-point check.`;
  }

  if (q.includes("structure") || q.includes("outline") || q.includes("explain")) {
    return (
      `Recommended structure for "${challenge.title}": ` +
      `1) Core definition directly answering the prompt, ` +
      `2) Key comparison or mechanism (${hints[0] || challenge.topic}), ` +
      `3) Short real-world example.`
    );
  }

  const clue = hints[Math.min(hintStep, Math.max(0, hints.length - 1))];
  return clue
    ? `Interview Coach Tip: ${clue}`
    : `Focus on addressing: ${(challenge.constraints || []).join("; ")}`;
}

export async function askCodingAssistant({
  challenge,
  language,
  code,
  lastRun,
  prompt,
  hintStep = 0,
}) {
  if (AI_ASSISTANT_URL) {
    const res = await fetch(`${AI_ASSISTANT_URL}/assist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challengeId: challenge.id,
        language,
        code,
        lastRun,
        prompt,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.reply) return data.reply;
    }
  }

  const q = String(prompt || "").toLowerCase();
  const hints = challenge.hints || [];

  if (q.includes("solution") || q.includes("full code") || q.includes("give me the answer")) {
    return (
      "I can't reveal the complete solution, because working through it yourself builds real problem-solving skill. " +
      `Start with this clue for **${challenge.title}**: ${hints[0] || "Break the input into smaller steps and trace sample 1 by hand."}`
    );
  }

  if (q.includes("error") || q.includes("debug") || q.includes("wrong") || q.includes("fail")) {
    if (!lastRun) {
      return "Run your code first using **Run Code** so I can inspect the output or error message and walk you through fixing it.";
    }
    if (lastRun.status === "Compilation Error") {
      return (
        `You hit a **Compilation Error**: \`${lastRun.error}\`.\n` +
        `Check that your ${language} function/class signature matches the starter template and all brackets, quotes, and block colons are properly closed.`
      );
    }
    if (lastRun.status === "Runtime Error") {
      return (
        `A **Runtime Error** occurred (\`${lastRun.error}\`). ` +
        `Trace empty inputs, out-of-bounds indices, or division-by-zero edge cases against the constraints (${(challenge.constraints || []).join(", ")}).`
      );
    }
    if (lastRun.status === "Wrong Answer") {
      const failed = (lastRun.results || []).find((r) => !r.passed);
      const detail = failed
        ? failed.input
          ? `Case ${failed.caseNumber} (${failed.input} -> expected ${failed.expected}, got ${failed.actual})`
          : `Question ${failed.caseNumber}`
        : "an item";
      return (
        `Check ${detail}.\n` +
        `Hint to check your logic: ${hints[Math.min(1, hints.length - 1)] || "Walk through your reasoning step by step on the failing item."}`
      );
    }
    return "Your latest run is **Accepted**! You can ask for **Suggest improvements** to review time/space complexity or edge cases.";
  }

  if (q.includes("improv") || q.includes("optim") || q.includes("complex")) {
    return (
      `For **${challenge.title}** (${challenge.topic}), look at whether nested loops can be replaced with a single pass using a Hash Map, Set, or Two Pointers. ` +
      (hints[hints.length - 1] || "Check time and auxiliary space against the maximum constraint size.")
    );
  }

  if (q.includes("hint") || q.includes("step")) {
    const idx = Math.min(hintStep, Math.max(0, hints.length - 1));
    return hints[idx]
      ? `**Hint ${idx + 1} of ${hints.length}:** ${hints[idx]}`
      : "Trace the first sample test case step-by-step and write down what state changes on each iteration.";
  }

  if (q.includes("explain") || q.includes("understand")) {
    const sample = challenge.sampleCases?.[0];
    return (
      `In **${challenge.title}**, your goal is: ${challenge.statement} ` +
      (sample
        ? `Take Sample 1 (${sample.input}): expected output is \`${sample.expected}\` because ${sample.explanation || "it satisfies all problem conditions."}`
        : "")
    );
  }

  const fallbackHint = hints[Math.min(hintStep, Math.max(0, hints.length - 1))];
  return (
    `Good question about **${challenge.title}** (${language}). ` +
    (fallbackHint
      ? `Try focusing on this step: ${fallbackHint}`
      : "Check the Input/Output format and test your function on the sample cases using Run Code.")
  );
}

export function computeArenaSkillSync(studentId = currentStudent.id) {
  const readSection = (section) => {
    const cfg = SECTION_SOURCES[section];
    const savedStatuses = readStorage(
      `${STORAGE_PREFIX}.status.${section}.${studentId}`,
      {},
    );
    const submissions = getSavedSubmissionsBySection(section, studentId);
    const challenges = cfg.data
      .filter(isStudentVisibleChallenge)
      .map((c) => ({
        ...c,
        status: savedStatuses[c.id]?.status || c.initialStatus || "Not Started",
      }));
    return { challenges, submissions };
  };

  const coding = readSection("coding");
  const aptitude = readSection("aptitude");
  const interview = readSection("interview");

  const allChallenges = [
    ...coding.challenges,
    ...aptitude.challenges,
    ...interview.challenges,
  ];
  const allSubmissions = [
    ...coding.submissions,
    ...aptitude.submissions,
    ...interview.submissions,
  ];

  const isSolved = (c) => c.status === "Solved";
  const hasAttempt = (c) => c.status === "Attempted" || isSolved(c);

  const scoreFromPool = (pool, baseLevel) => {
    if (pool.length === 0) return { level: baseLevel, solved: 0, total: 0 };
    const solved = pool.filter(isSolved).length;
    const attempted = pool.filter(hasAttempt).length;
    const subBoost = allSubmissions.filter(
      (s) =>
        s.verdict === "Accepted" &&
        pool.some((c) => c.id === s.challengeId),
    ).length;
    const pctSolved = Math.round((solved / pool.length) * 35);
    const pctAttempt = Math.round((attempted / pool.length) * 10);
    const level = Math.min(100, Math.max(baseLevel, baseLevel + pctSolved + pctAttempt + Math.min(10, subBoost * 2)));
    return { level, solved, total: pool.length };
  };

  const techSpecs = [
    {
      id: 1,
      name: "Python",
      category: "Programming",
      base: 58,
      match: (c) =>
        (c.languages || []).includes("Python") ||
        (c.topic || "").includes("Python"),
    },
    {
      id: 2,
      name: "JavaScript & React",
      category: "Frontend",
      base: 56,
      match: (c) =>
        (c.languages || []).includes("JavaScript") ||
        (c.topic || "").includes("JavaScript") ||
        (c.topic || "").includes("React"),
    },
    {
      id: 3,
      name: "SQL & Databases",
      category: "Database",
      base: 54,
      match: (c) =>
        (c.languages || []).includes("SQL") ||
        (c.topic || "").includes("SQL"),
    },
    {
      id: 4,
      name: "Data Structures & Algorithms",
      category: "Programming",
      base: 55,
      match: (c) =>
        [
          "Loops & Conditionals",
          "Strings",
          "Arrays & Hashing",
          "Stacks & Queues",
          "Two Pointers",
          "Recursion & DP",
          "Graphs",
          "Trees & Tries",
        ].includes(c.topic),
    },
    {
      id: 5,
      name: "Backend & REST APIs",
      category: "Backend",
      base: 48,
      match: (c) =>
        (c.topic || "").includes("Backend") ||
        (c.topic || "").includes("Stacks") ||
        (c.topic || "").includes("Graphs"),
    },
    {
      id: 6,
      name: "Data Interpretation & Analytics",
      category: "Data",
      base: 50,
      match: (c) =>
        (c.topic || "").includes("Data Interpretation") ||
        (c.topic || "").includes("SQL"),
    },
  ];

  const projectSnap = getSavedProjectSnapshot(studentId);
  const meMember =
    projectSnap.members.find((m) => m.studentId === studentId) ||
    projectSnap.members[0] ||
    null;

  const projectContribRows = meMember
    ? projectSnap.projects
        .filter((p) => (p.teamIds || []).includes(meMember.id))
        .map((p) => {
          const allRows = computeContributions({
            project: p,
            members: projectSnap.members,
            tasks: projectSnap.tasks,
            commits: projectSnap.commits,
            pullRequests: projectSnap.pullRequests,
          });
          const mine = allRows.find((r) => r.id === meMember.id);
          return {
            project: p,
            isLead: roleOf(p, meMember) === "Team Lead",
            approved: p.review?.status === "Approved" || Boolean(p.verified),
            row: mine || {
              tasksTotal: 0,
              tasksDone: 0,
              commits: 0,
              merged: 0,
              reviews: 0,
              share: 0,
            },
          };
        })
    : [];

  const tasksDone = projectContribRows.reduce((s, x) => s + x.row.tasksDone, 0);
  const tasksTotal = projectContribRows.reduce((s, x) => s + x.row.tasksTotal, 0);
  const commitsCount = projectContribRows.reduce((s, x) => s + x.row.commits, 0);
  const mergedPRs = projectContribRows.reduce((s, x) => s + x.row.merged, 0);
  const reviewsGiven = projectContribRows.reduce((s, x) => s + x.row.reviews, 0);
  const avgProjectShare = projectContribRows.length
    ? Math.round(
        projectContribRows.reduce((s, x) => s + x.row.share, 0) /
          projectContribRows.length,
      )
    : 0;
  const leadProjects = projectContribRows.filter((x) => x.isLead).length;
  const approvedProjects = projectContribRows.filter((x) => x.approved).length;
  const docsUploaded = meMember
    ? projectSnap.docs.filter((d) => d.uploadedBy === meMember.name).length
    : 0;

  const hrChallenges = interview.challenges.filter((c) =>
    (c.languages || []).includes("HR Round"),
  );
  const drafts = readStorage(`${STORAGE_PREFIX}.drafts.${studentId}`, {});

  // Identify soft skills demonstrated across each HR Round answer (submitted text, draft text, or solved HR prompt)
  const hrAnswerSkillsMap = new Map();
  hrChallenges.forEach((ch) => {
    const latestSub = interview.submissions.find((s) => s.challengeId === ch.id);
    const answerText = latestSub?.answerText || drafts[`${ch.id}:interview`] || "";
    const fromText = identifySoftSkillsFromAnswer(answerText, ch);
    const explicit = Array.isArray(latestSub?.identifiedSoftSkills)
      ? latestSub.identifiedSoftSkills
      : [];
    const fallbackByTopic =
      ch.status === "Solved" && fromText.length === 0 && explicit.length === 0
        ? identifySoftSkillsFromAnswer(ch.sampleAnswer || ch.statement, ch)
        : [];
    hrAnswerSkillsMap.set(ch.id, new Set([...fromText, ...explicit, ...fallbackByTopic]));
  });

  const softSpecs = [
    {
      id: 1,
      name: "Communication",
      base: 48,
      hrTopics: ["HR Introduction", "Career & Motivation", "HR Readiness"],
      projectPoints: Math.min(24, docsUploaded * 8 + reviewsGiven * 5 + approvedProjects * 6),
      projectEvidence: `${docsUploaded} doc(s) · ${reviewsGiven} PR review(s)`,
    },
    {
      id: 2,
      name: "Teamwork",
      base: 50,
      hrTopics: ["Teamwork & Conflict", "HR Introduction"],
      projectPoints: Math.min(
        28,
        Math.round(avgProjectShare * 0.35) + mergedPRs * 5 + reviewsGiven * 3,
      ),
      projectEvidence: `${avgProjectShare}% avg share · ${mergedPRs} PR(s) · ${reviewsGiven} review(s)`,
    },
    {
      id: 3,
      name: "Problem Solving",
      base: 50,
      hrTopics: ["Teamwork & Conflict", "HR Readiness"],
      projectPoints: Math.min(26, tasksDone * 5 + commitsCount * 3),
      projectEvidence: `${tasksDone}/${tasksTotal} project tasks · ${commitsCount} commits`,
    },
    {
      id: 4,
      name: "Adaptability & Resilience",
      base: 48,
      hrTopics: ["Self-Awareness", "Resilience & Growth", "HR Readiness"],
      projectPoints: Math.min(24, approvedProjects * 10 + reviewsGiven * 4 + (tasksDone > 0 ? 6 : 0)),
      projectEvidence: `${approvedProjects} approved project(s) · review iterations`,
    },
    {
      id: 5,
      name: "Leadership & Ownership",
      base: 48,
      hrTopics: ["Teamwork & Conflict", "Resilience & Growth", "Career & Motivation"],
      projectPoints: Math.min(28, leadProjects * 12 + tasksDone * 4 + docsUploaded * 4),
      projectEvidence: `${leadProjects} team lead role(s) · ${tasksDone} tasks delivered`,
    },
  ];

  const technicalSkills = techSpecs.map((spec) => {
    const pool = allChallenges.filter(spec.match);
    const stat = scoreFromPool(pool, spec.base);
    return {
      id: spec.id,
      name: spec.name,
      category: spec.category,
      level: stat.level,
      solvedCount: stat.solved,
      totalCount: stat.total,
      arenaSynced: true,
    };
  });

  const softSkills = softSpecs.map((spec) => {
    const matchingHr = hrChallenges.filter(
      (c) =>
        spec.hrTopics.includes(c.topic) ||
        hrAnswerSkillsMap.get(c.id)?.has(spec.name),
    );
    const hrMatchedCount = matchingHr.filter(
      (c) => c.status === "Solved" || hrAnswerSkillsMap.get(c.id)?.has(spec.name),
    ).length;
    const hrBoost = matchingHr.length
      ? Math.round((hrMatchedCount / matchingHr.length) * 28)
      : 0;
    const level = Math.min(100, spec.base + spec.projectPoints + hrBoost);

    return {
      id: spec.id,
      name: spec.name,
      level,
      solvedCount: hrMatchedCount,
      totalCount: matchingHr.length,
      projectEvidence: spec.projectEvidence,
      hrEvidence: `${hrMatchedCount}/${matchingHr.length} HR responses`,
      arenaSynced: true,
    };
  });

  const codingSolved = coding.challenges.filter(isSolved).length;
  const aptitudeSolved = aptitude.challenges.filter(isSolved).length;
  const interviewSolved = interview.challenges.filter(isSolved).length;
  const hrSolved = hrChallenges.filter(isSolved).length;
  const hrSignalsCount = Array.from(hrAnswerSkillsMap.values()).reduce(
    (sum, set) => sum + set.size,
    0,
  );
  const totalPoints = allChallenges
    .filter(isSolved)
    .reduce((sum, c) => sum + Number(c.points || 0), 0);

  return {
    technicalSkills,
    softSkills,
    summary: {
      codingSolved,
      codingTotal: coding.challenges.length,
      aptitudeSolved,
      aptitudeTotal: aptitude.challenges.length,
      interviewSolved,
      interviewTotal: interview.challenges.length,
      totalSolved: codingSolved + aptitudeSolved + interviewSolved,
      totalChallenges: allChallenges.length,
      totalPoints,
      hrSolved,
      hrTotal: hrChallenges.length,
      hrSignalsCount,
      avgProjectShare,
      tasksDone,
      tasksTotal,
      commitsCount,
      reviewsGiven,
      docsUploaded,
    },
  };
}

