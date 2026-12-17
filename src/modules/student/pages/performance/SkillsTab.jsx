import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import ProgressBar from "../../components/common/ProgressBar";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import ProgressRing from "../../components/charts/ProgressRing";

import {
  SUGGESTED_TECH_SKILLS,
  SUGGESTED_SOFT_SKILLS,
  getSkillAssessmentQuestions,
} from "../../data/skillAssessments";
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
const LETTERS = ["A", "B", "C", "D"];

// Used for both Technical skills (kind="technical") and Soft skills (kind="soft").
// Skill levels are strictly decided by taking the skill assessment test.
export default function SkillsTab({ kind, skills, setSkills, notify }) {
  const technical = kind === "technical";
  const noun = technical ? "technical skill" : "soft skill";

  const [category, setCategory] = useState("");
  const [modal, setModal] = useState({ show: false, editing: null });
  const [form, setForm] = useState({ name: "", category: "", level: "" });
  const [errors, setErrors] = useState({});
  const [toDelete, setToDelete] = useState(null);

  // Mandatory skill assessment workflow state: phase = "setup" | "test" | "result"
  const [assessment, setAssessment] = useState({
    show: false,
    reassessing: null,
    phase: "setup",
    name: "",
    category: "",
    errors: {},
    questions: [],
    index: 0,
    answers: {},
    result: null,
  });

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
  const closeAssessment = () =>
    setAssessment((prev) => ({ ...prev, show: false }));

  const nameRules = (ignoreId = null) => [
    required("Skill name"),
    minLength(2, "Skill name"),
    (v) =>
      skills.some(
        (s) =>
          s.name.toLowerCase() === v.trim().toLowerCase() &&
          s.id !== ignoreId,
      )
        ? "This skill is already in your list"
        : "",
  ];

  const editRules = {
    name: nameRules(modal.editing?.id),
    ...(technical ? { category: [required("Category")] } : {}),
  };

  const openAdd = () => {
    setAssessment({
      show: true,
      reassessing: null,
      phase: "setup",
      name: "",
      category: "",
      errors: {},
      questions: [],
      index: 0,
      answers: {},
      result: null,
    });
  };

  const openReassess = (skill) => {
    const questions = getSkillAssessmentQuestions(
      skill.name,
      skill.category,
      kind,
    );
    setAssessment({
      show: true,
      reassessing: skill,
      phase: "test",
      name: skill.name,
      category: skill.category || "",
      errors: {},
      questions,
      index: 0,
      answers: {},
      result: null,
    });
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

  const submitEdit = () => {
    const errs = validate(form, editRules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSkills((prev) =>
      prev.map((s) =>
        s.id === modal.editing.id
          ? {
              ...s,
              name: form.name.trim(),
              ...(technical ? { category: form.category } : {}),
            }
          : s,
      ),
    );
    notify("Skill details updated");
    close();
  };

  const startAssessmentTest = (e) => {
    e.preventDefault();
    const setupRules = {
      name: nameRules(assessment.reassessing?.id),
      ...(technical ? { category: [required("Category")] } : {}),
    };
    const errs = validate(
      { name: assessment.name, category: assessment.category },
      setupRules,
    );
    if (Object.keys(errs).length) {
      setAssessment((prev) => ({ ...prev, errors: errs }));
      return;
    }

    const questions = getSkillAssessmentQuestions(
      assessment.name,
      assessment.category,
      kind,
    );
    setAssessment((prev) => ({
      ...prev,
      phase: "test",
      errors: {},
      questions,
      index: 0,
      answers: {},
      result: null,
    }));
  };

  const submitAssessmentTest = () => {
    const { questions, answers, name, category: cat, reassessing } = assessment;
    const total = questions.length;
    const correct = questions.filter((q) => answers[q.id] === q.answer).length;
    const scorePercent = total ? Math.round((correct / total) * 100) : 0;
    const tier = skillLevel(scorePercent);

    if (reassessing) {
      setSkills((prev) =>
        prev.map((s) =>
          s.id === reassessing.id
            ? {
                ...s,
                level: scorePercent,
                assessed: true,
                assessmentScore: `${correct}/${total}`,
              }
            : s,
        ),
      );
      notify(`${name} reassessed: ${scorePercent}% (${tier})`);
    } else {
      setSkills((prev) => [
        {
          id: Date.now(),
          name: name.trim(),
          ...(technical ? { category: cat } : {}),
          level: scorePercent,
          assessed: true,
          assessmentScore: `${correct}/${total}`,
        },
        ...prev,
      ]);
      notify(`${name.trim()} added at ${scorePercent}% (${tier})`);
    }

    setAssessment((prev) => ({
      ...prev,
      phase: "result",
      result: { correct, total, scorePercent, tier },
    }));
  };

  const confirmDelete = () => {
    setSkills((prev) => prev.filter((s) => s.id !== toDelete.id));
    setToDelete(null);
    notify("Skill removed");
  };

  const suggestionPool = technical
    ? SUGGESTED_TECH_SKILLS
    : SUGGESTED_SOFT_SKILLS;
  const availableSuggestions = suggestionPool.filter(
    (item) =>
      !skills.some((s) => s.name.toLowerCase() === item.name.toLowerCase()),
  );

  const currentQuestion = assessment.questions[assessment.index];
  const answeredCount = Object.keys(assessment.answers).length;
  const allAnswered =
    assessment.questions.length > 0 &&
    answeredCount === assessment.questions.length;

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
                <i className="bi bi-clipboard-check me-1" />
                Add skill via test
              </button>
            </div>
          </div>
          <div className="card-body">
            {list.length === 0 ? (
              <EmptyState
                icon="bi-lightning"
                title={`No ${noun}s`}
                text={`Take a short skill assessment test to add a ${noun}.`}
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
                      {s.assessed && (
                        <span className="small text-muted ms-2">
                          <i className="bi bi-patch-check-fill text-primary me-1" />
                          Assessed ({s.assessmentScore})
                        </span>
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
                        onClick={() => openReassess(s)}
                        title="Retake assessment test"
                        aria-label="Retake assessment test"
                      >
                        <i className="bi bi-clipboard-check" />
                      </button>
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => openEdit(s)}
                        aria-label="Edit skill details"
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
              {technical ? "Technical" : "Soft"} skill levels are decided
              strictly by the skill assessment test and cannot be set manually.
            </div>
          </div>
        </div>
      </div>

      {/* Edit skill name/category only — level is strictly controlled by assessment */}
      <FormModal
        show={modal.show}
        title={`Edit ${noun}`}
        onClose={close}
        onSubmit={submitEdit}
        submitLabel="Save changes"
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
              className="col-12"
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
          <div className="col-12">
            <div className="p-2 rounded bg-light small text-muted">
              Current level:{" "}
              <strong>
                {form.level}% ({skillLevel(Number(form.level))})
              </strong>
              . Levels cannot be edited manually — use{" "}
              <strong>Retake assessment</strong> to update it.
            </div>
          </div>
        </div>
      </FormModal>

      {/* Mandatory Skill Assessment Modal for Technical & Soft Skills */}
      <FormModal
        show={assessment.show}
        title={
          assessment.reassessing
            ? `Skill Assessment · ${assessment.name}`
            : assessment.phase === "setup"
              ? `Add ${technical ? "Technical" : "Soft"} Skill (Assessment Required)`
              : `Skill Assessment · ${assessment.name}`
        }
        size={assessment.phase === "setup" ? "md" : "lg"}
        onClose={closeAssessment}
        hideFooter
      >
        {assessment.phase === "setup" && (
          <div>
            <div className="alert alert-info small mb-3">
              To keep {noun} levels accurate, choose your skill and complete a
              quick 5-question assessment. Your level is calculated
              automatically from your score.
            </div>

            {availableSuggestions.length > 0 && (
              <div className="mb-3">
                <div className="small text-muted mb-1">Quick pick a skill:</div>
                <div className="d-flex flex-wrap gap-1">
                  {availableSuggestions.map((item) => (
                    <button
                      type="button"
                      key={item.name}
                      className={`btn btn-sm ${
                        assessment.name.toLowerCase() ===
                        item.name.toLowerCase()
                          ? "btn-primary"
                          : "btn-outline-secondary"
                      }`}
                      onClick={() =>
                        setAssessment((prev) => ({
                          ...prev,
                          name: item.name,
                          category: item.category || "",
                          errors: {},
                        }))
                      }
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="row g-3">
              <FormField
                className={technical ? "col-md-7" : "col-12"}
                label="Skill name"
                name="skillName"
                required
                placeholder={
                  technical
                    ? "e.g. TypeScript, Spring Boot, SQL"
                    : "e.g. Public Speaking, Critical Thinking"
                }
                value={assessment.name}
                onChange={(e) =>
                  setAssessment((prev) => ({
                    ...prev,
                    name: e.target.value,
                    errors: { ...prev.errors, name: "" },
                  }))
                }
                error={assessment.errors.name}
              />
              {technical && (
                <FormField
                  className="col-md-5"
                  label="Category"
                  name="skillCategory"
                  type="select"
                  required
                  options={CATEGORIES}
                  value={assessment.category}
                  onChange={(e) =>
                    setAssessment((prev) => ({
                      ...prev,
                      category: e.target.value,
                      errors: { ...prev.errors, category: "" },
                    }))
                  }
                  error={assessment.errors.category}
                />
              )}
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={closeAssessment}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={startAssessmentTest}
              >
                <i className="bi bi-play-fill me-1" /> Start Assessment Test
              </button>
            </div>
          </div>
        )}

        {assessment.phase === "test" && currentQuestion && (
          <div>
            <div className="mb-3">
              <ProgressBar
                label={`Question ${assessment.index + 1} of ${assessment.questions.length} · ${answeredCount} answered`}
                value={Math.round(
                  (answeredCount / assessment.questions.length) * 100,
                )}
                showValue={false}
              />
            </div>

            <div className="quiz-question">{currentQuestion.text}</div>

            {currentQuestion.options.map((opt, idx) => (
              <button
                type="button"
                key={opt}
                className={`quiz-option ${
                  assessment.answers[currentQuestion.id] === idx
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  setAssessment((prev) => ({
                    ...prev,
                    answers: { ...prev.answers, [currentQuestion.id]: idx },
                  }))
                }
              >
                <span className="quiz-letter">{LETTERS[idx]}</span>
                <span>{opt}</span>
              </button>
            ))}

            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-4">
              <div className="quiz-dots">
                {assessment.questions.map((q, idx) => (
                  <button
                    type="button"
                    key={q.id}
                    className={`quiz-dot ${
                      idx === assessment.index
                        ? "current"
                        : assessment.answers[q.id] !== undefined
                          ? "answered"
                          : ""
                    }`}
                    onClick={() =>
                      setAssessment((prev) => ({ ...prev, index: idx }))
                    }
                    aria-label={`Go to question ${idx + 1}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={assessment.index === 0}
                  onClick={() =>
                    setAssessment((prev) => ({
                      ...prev,
                      index: prev.index - 1,
                    }))
                  }
                >
                  Previous
                </button>
                {assessment.index < assessment.questions.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() =>
                      setAssessment((prev) => ({
                        ...prev,
                        index: prev.index + 1,
                      }))
                    }
                  >
                    Next
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!allAnswered}
                  onClick={submitAssessmentTest}
                >
                  Submit Assessment
                </button>
              </div>
            </div>
            {!allAnswered && (
              <div className="small text-muted text-end mt-2">
                Answer all {assessment.questions.length} questions to calculate
                your skill level.
              </div>
            )}
          </div>
        )}

        {assessment.phase === "result" && assessment.result && (
          <div>
            <div className="quiz-result">
              <ProgressRing
                value={assessment.result.scorePercent}
                size={130}
                stroke={12}
                color={
                  assessment.result.scorePercent >= 60
                    ? "#2e9e6b"
                    : assessment.result.scorePercent >= 40
                      ? "#3478c8"
                      : "#d9534f"
                }
              />
              <h4 className="mt-3 mb-1">
                {assessment.name} · {assessment.result.scorePercent}% (
                {assessment.result.tier})
              </h4>
              <div className="text-muted">
                You answered {assessment.result.correct} out of{" "}
                {assessment.result.total} questions correctly. Your skill level
                has been saved automatically.
              </div>
            </div>

            <div className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
              Assessment review
            </div>
            {assessment.questions.map((q, idx) => {
              const mine = assessment.answers[q.id];
              const ok = mine === q.answer;
              return (
                <div className={`review-item ${ok ? "ok" : "bad"}`} key={q.id}>
                  <div className="fw-semibold mb-1">
                    {idx + 1}. {q.text}
                  </div>
                  <div className="small">
                    Your answer:{" "}
                    <strong className={ok ? "text-success" : "text-danger"}>
                      {q.options[mine]}
                    </strong>
                  </div>
                  {!ok && (
                    <div className="small">
                      Correct answer:{" "}
                      <strong className="text-success">
                        {q.options[q.answer]}
                      </strong>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="d-flex justify-content-end mt-3">
              <button
                type="button"
                className="btn btn-primary"
                onClick={closeAssessment}
              >
                Done
              </button>
            </div>
          </div>
        )}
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
