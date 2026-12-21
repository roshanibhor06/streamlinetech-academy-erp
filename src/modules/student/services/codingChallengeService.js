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

  if (mode === "submit") {
    await sendData("post", `/interview-challenges/${challenge.id}/submit`, {
      studentId,
      words,
      covered,
      total,
      verdict: status,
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

  const softSpecs = [
    {
      id: 1,
      name: "Problem Solving",
      base: 58,
      match: (c) =>
        [
          "Logical Reasoning",
          "Quantitative Aptitude",
          "Probability & Permutations",
          "Arrays & Hashing",
          "Two Pointers",
        ].includes(c.topic),
    },
    {
      id: 2,
      name: "Communication",
      base: 54,
      match: (c) =>
        [
          "HR Introduction",
          "Career & Motivation",
          "HR Readiness",
        ].includes(c.topic) || c.roundType === "HR",
    },
    {
      id: 3,
      name: "Teamwork",
      base: 60,
      match: (c) => (c.topic || "").includes("Teamwork"),
    },
    {
      id: 4,
      name: "Time Management",
      base: 52,
      match: (c) =>
        (c.topic || "").includes("Time & Work") ||
        aptitude.challenges.some((a) => a.id === c.id),
    },
    {
      id: 5,
      name: "Resilience & Leadership",
      base: 52,
      match: (c) =>
        ["Self-Awareness", "Resilience & Growth"].includes(c.topic),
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
    const pool = allChallenges.filter(spec.match);
    const stat = scoreFromPool(pool, spec.base);
    return {
      id: spec.id,
      name: spec.name,
      level: stat.level,
      solvedCount: stat.solved,
      totalCount: stat.total,
      arenaSynced: true,
    };
  });

  const codingSolved = coding.challenges.filter(isSolved).length;
  const aptitudeSolved = aptitude.challenges.filter(isSolved).length;
  const interviewSolved = interview.challenges.filter(isSolved).length;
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
    },
  };
}

