import { daysUntil } from "./formatters";

export const DIFF_VARIANT = {
  Easy: "success",
  Medium: "warning",
  Hard: "danger",
};

export const CODING_DIFF_VARIANT = {
  Beginner: "success",
  Easy: "success",
  Intermediate: "primary",
  Advanced: "danger",
};

export const VERDICT_VARIANT = {
  Accepted: "success",
  "Wrong Answer": "warning",
  "Compilation Error": "danger",
  "Runtime Error": "danger",
};

// A challenge that is not completed and past its deadline shows as Overdue.
export function effectiveStatus(c) {
  if (c.status !== "Completed" && daysUntil(c.deadline) < 0) return "Overdue";
  return c.status;
}

// Progress toward locked achievements. Returns null when no rule exists.
export function achievementProgress(a, ctx) {
  if (a.id === "ac5") return { current: ctx.interviewDone ?? 0, target: 3 };
  if (a.id === "ac6")
    return {
      current: ctx.rank <= 5 ? 1 : 0,
      target: 1,
      text: `You are rank ${ctx.rank}`,
    };
  return null;
}

export function isEarned(a, ctx) {
  if (a.earned) return true;
  const p = achievementProgress(a, ctx);
  return !!p && p.current >= p.target;
}
