export function skillLevel(value) {
  if (value >= 80) return "Advanced";
  if (value >= 60) return "Intermediate";
  if (value >= 40) return "Beginner";
  return "Novice";
}

export const LEVEL_VARIANT = {
  Advanced: "success",
  Intermediate: "primary",
  Beginner: "warning",
  Novice: "neutral",
};

export function skillColor(value) {
  if (value >= 80) return "success";
  if (value >= 60) return "primary";
  if (value >= 40) return "warning";
  return "danger";
}

export function gradeVariant(grade) {
  if (grade === "A+" || grade === "A") return "success";
  if (grade === "B+" || grade === "B") return "primary";
  return "warning";
}

export const average = (list, key) =>
  list.length
    ? Math.round(list.reduce((sum, item) => sum + item[key], 0) / list.length)
    : 0;
