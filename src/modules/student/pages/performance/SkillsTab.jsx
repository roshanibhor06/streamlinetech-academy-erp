import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import ProgressBar from "../../components/common/ProgressBar";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import ProgressRing from "../../components/charts/ProgressRing";

import { validate, required, minLength } from "../../utils/validators";
import {
  average,
  LEVEL_VARIANT,
  skillColor,
  skillLevel,
} from "../../utils/performanceHelpers";

const CATEGORIES = [
  "Programming",
  "Frontend",
  "Backend",
  "Database",
  "Data",
  "Tools",
  "Other",
];
const LEVELS = ["Advanced", "Intermediate", "Beginner", "Novice"];

// Used for both Technical skills (kind="technical") and Soft skills (kind="soft").
export default function SkillsTab({ kind, skills, setSkills, notify }) {
  const technical = kind === "technical";
  const noun = technical ? "technical skill" : "soft skill";

  const [category, setCategory] = useState("");
  const [modal, setModal] = useState({ show: false, editing: null });
  const [form, setForm] = useState({ name: "", category: "", level: "" });
  const [errors, setErrors] = useState({});
  const [toDelete, setToDelete] = useState(null);

  const categories = [
    ...new Set(skills.map((s) => s.category).filter(Boolean)),
  ];
  const list = skills
    .filter((s) => !category || s.category === category)
    .sort((a, b) => b.level - a.level);

  const avg = average(skills, "level");
  const focus = [...skills].sort((a, b) => a.level - b.level).slice(0, 3);
  const counts = LEVELS.map((l) => ({
    level: l,
    count: skills.filter((s) => skillLevel(s.level) === l).length,
  }));

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const close = () => setModal({ show: false, editing: null });

  const rules = {
    name: [
      required("Skill name"),
      minLength(2, "Skill name"),
      (v) =>
        skills.some(
          (s) =>
            s.name.toLowerCase() === v.trim().toLowerCase() &&
            s.id !== modal.editing?.id,
        )
          ? "This skill is already in your list"
          : "",
    ],
    level: [
      required("Level"),
      (v) =>
        Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 100
          ? ""
          : "Enter a whole number from 0 to 100",
    ],
  };
  if (technical) rules.category = [required("Category")];

  const openAdd = () => {
    setForm({ name: "", category: "", level: "" });
    setErrors({});
    setModal({ show: true, editing: null });
  };

  const openEdit = (s) => {
    setForm({
      name: s.name,
      category: s.category || "",
      level: String(s.level),
    });
    setErrors({});
    setModal({ show: true, editing: s });
  };

  const submit = () => {
    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const record = { name: form.name.trim(), level: Number(form.level) };
    if (technical) record.category = form.category;

    if (modal.editing) {
      setSkills((prev) =>
        prev.map((s) => (s.id === modal.editing.id ? { ...s, ...record } : s)),
      );
      notify("Skill updated");
    } else {
      setSkills((prev) => [{ id: Date.now(), ...record }, ...prev]);
      notify("Skill added");
    }
    close();
  };

  const confirmDelete = () => {
    setSkills((prev) => prev.filter((s) => s.id !== toDelete.id));
    setToDelete(null);
    notify("Skill removed");
  };

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <div className="card mb-3">
          <div className="card-header">
            Overall {technical ? "technical" : "soft"} level
          </div>
          <div className="card-body text-center">
            <ProgressRing value={avg} size={130} stroke={12} label="average" />
            <div className="mt-3 fw-semibold" style={{ color: "var(--navy)" }}>
              {skillLevel(avg)}
            </div>
            <div className="small text-muted">
              Across {skills.length} skills
            </div>
            <div className="d-flex justify-content-center flex-wrap gap-2 mt-3">
              {counts
                .filter((c) => c.count > 0)
                .map((c) => (
                  <StatusBadge
                    key={c.level}
                    status={`${c.level}: ${c.count}`}
                    variant={LEVEL_VARIANT[c.level]}
                  />
                ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">Focus areas</div>
          <div className="card-body">
            {focus.length === 0 ? (
              <div className="small text-muted">
                Add skills to see focus areas.
              </div>
            ) : (
              focus.map((s) => (
                <div className="focus-item" key={s.id}>
                  <span>{s.name}</span>
                  <strong>{s.level}%</strong>
                </div>
              ))
            )}
            <div className="small text-muted mt-2">
              Your three lowest skills. Improving these lifts your overall level
              the most.
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>{technical ? "Technical skills" : "Soft skills"}</span>
            <div className="d-flex gap-2">
              {technical && (
                <select
                  className="form-select form-select-sm"
                  style={{ width: "auto" }}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">Category: All</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openAdd}
              >
                <i className="bi bi-plus-lg me-1" /> Add skill
              </button>
            </div>
          </div>
          <div className="card-body">
            {list.length === 0 ? (
              <EmptyState
                icon="bi-lightning"
                title={`No ${noun}s`}
                text="Add a skill to start tracking it."
              />
            ) : (
              list.map((s) => (
                <div className="skill-row" key={s.id}>
                  <div className="skill-head">
                    <div>
                      <span className="skill-name">{s.name}</span>
                      {s.category && (
                        <span className="chip ms-2 mb-0">{s.category}</span>
                      )}
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <StatusBadge
                        status={skillLevel(s.level)}
                        variant={LEVEL_VARIANT[skillLevel(s.level)]}
                      />
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => openEdit(s)}
                        aria-label="Edit"
                      >
                        <i className="bi bi-pencil" />
                      </button>
                      <button
                        type="button"
                        className="action-btn danger"
                        onClick={() => setToDelete(s)}
                        aria-label="Remove"
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </div>
                  <ProgressBar
                    value={s.level}
                    color={skillColor(s.level)}
                    height={8}
                  />
                </div>
              ))
            )}
            <div className="small text-muted mt-3">
              These levels are self-assessed. Trainer-verified skills appear in
              your Skill passport.
            </div>
          </div>
        </div>
      </div>

      <FormModal
        show={modal.show}
        title={modal.editing ? `Edit ${noun}` : `Add ${noun}`}
        onClose={close}
        onSubmit={submit}
        submitLabel={modal.editing ? "Save changes" : "Add skill"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Skill name"
            name="name"
            required
            value={form.name}
            onChange={onChange}
            error={errors.name}
          />
          {technical && (
            <FormField
              className="col-md-6"
              label="Category"
              name="category"
              type="select"
              required
              options={CATEGORIES}
              value={form.category}
              onChange={onChange}
              error={errors.category}
            />
          )}
          <FormField
            className={technical ? "col-md-6" : "col-12"}
            label="Your level (0 to 100)"
            name="level"
            type="number"
            required
            value={form.level}
            onChange={onChange}
            error={errors.level}
          />
          {form.level !== "" &&
            Number(form.level) >= 0 &&
            Number(form.level) <= 100 && (
              <div className="col-12 small text-muted">
                This counts as <strong>{skillLevel(Number(form.level))}</strong>
                .
              </div>
            )}
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Remove this skill?"
        message={
          toDelete ? `"${toDelete.name}" will be removed from your list.` : ""
        }
        confirmLabel="Remove"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
