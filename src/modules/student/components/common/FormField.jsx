// One labeled input with its validation message.
// type: text | email | tel | date | number | textarea | select
// For select, pass options as an array of strings.

export default function FormField({
  label,
  name,
  value,
  onChange,
  error,
  type = "text",
  options = [],
  placeholder,
  required = false,
  rows = 3,
  disabled = false,
  className = "",
  children,
}) {
  const common = {
    id: name,
    name,
    value: value ?? "",
    onChange,
    disabled,
    placeholder,
    className: `${type === "select" ? "form-select" : "form-control"} ${error ? "is-invalid" : ""}`,
  };

  return (
    <div className={className}>
      <label htmlFor={name} className="form-label">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>

      {children ? (
        children
      ) : type === "textarea" ? (
        <textarea rows={rows} {...common} />
      ) : type === "select" ? (
        <select {...common}>
          <option value="">Select...</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input type={type} {...common} />
      )}

      {error && <div className="field-error">{error}</div>}
    </div>
  );
}
