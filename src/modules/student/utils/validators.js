// Each rule returns an error message, or '' when the value is fine.

export const required =
  (label = "This field") =>
  (value) =>
    value === undefined || value === null || String(value).trim() === ""
      ? `${label} is required`
      : "";

export const email = () => (value) =>
  !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ? ""
    : "Enter a valid email address";

export const phone = () => (value) =>
  !value || /^[0-9+\-\s]{10,15}$/.test(value)
    ? ""
    : "Enter a valid phone number";

export const minLength =
  (n, label = "This field") =>
  (value) =>
    !value || String(value).trim().length >= n
      ? ""
      : `${label} must be at least ${n} characters`;

export const maxLength =
  (n, label = "This field") =>
  (value) =>
    !value || String(value).length <= n
      ? ""
      : `${label} must be at most ${n} characters`;

export const futureOrToday =
  (label = "Date") =>
  (value) => {
    if (!value) return "";
    const picked = new Date(value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return picked >= today ? "" : `${label} cannot be in the past`;
  };

/*
  validate(values, rules)
  rules example: { name: [required('Name')], email: [required('Email'), email()] }
  returns an object of errors; empty object means valid.
*/
export function validate(values, rules) {
  const errors = {};
  Object.keys(rules).forEach((field) => {
    for (const rule of rules[field]) {
      const message = rule(values[field], values);
      if (message) {
        errors[field] = message;
        break;
      }
    }
  });
  return errors;
}
