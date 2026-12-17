import { useEffect, useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";
import { formatDate } from "../../utils/formatters";
import {
  CODING_DIFF_VARIANT,
  VERDICT_VARIANT,
} from "../../utils/arenaHelpers";
import {
  askCodingAssistant,
  executeChallengeCode,
  loadDraftCode,
  saveDraftCode,
} from "../../services/codingChallengeService";

export default function CodingWorkspace({
  challenge,
  studentId,
  onBack,
  onSubmissionRecorded,
  notify,
}) {
  const [language, setLanguage] = useState(
    challenge.initialLanguage &&
      challenge.languages.includes(challenge.initialLanguage)
      ? challenge.initialLanguage
      : challenge.languages[0],
  );
  const [code, setCode] = useState(() =>
    loadDraftCode(
      studentId,
      challenge.id,
      language,
      challenge.starterCode?.[language] || "",
    ),
  );
  const [revealedHints, setRevealedHints] = useState(0);
  const [showAi, setShowAi] = useState(false);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [runningMode, setRunningMode] = useState("");
  const [lastRun, setLastRun] = useState(null);

  const handleLanguageChange = (nextLang) => {
    saveDraftCode(studentId, challenge.id, language, code);
    setLanguage(nextLang);
    setCode(
      loadDraftCode(
        studentId,
        challenge.id,
        nextLang,
        challenge.starterCode?.[nextLang] || "",
      ),
    );
    setLastRun(null);
  };

  useEffect(() => {
    saveDraftCode(studentId, challenge.id, language, code);
  }, [studentId, challenge.id, language, code]);

  const handleReset = () => {
    const starter = challenge.starterCode?.[language] || "";
    setCode(starter);
    saveDraftCode(studentId, challenge.id, language, starter);
    setLastRun(null);
    notify("Code reset.");
  };

  const handleEditorKeyDown = (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const start = e.target.selectionStart;
    const end = e.target.selectionEnd;
    setCode(`${code.slice(0, start)}  ${code.slice(end)}`);
    requestAnimationFrame(() => {
      e.target.selectionStart = e.target.selectionEnd = start + 2;
    });
  };

  const runOrSubmit = async (mode) => {
    setRunningMode(mode);
    try {
      const result = await executeChallengeCode({
        challenge,
        language,
        code,
        mode,
        studentId,
      });
      setLastRun({ ...result, mode });

      if (mode === "submit") {
        const passed = (result.results || []).filter((r) => r.passed).length;
        const total = (result.results || []).length;
        const firstAcceptance =
          result.status === "Accepted" && challenge.status !== "Solved";

        const submission = {
          id: `sub-${Date.now()}`,
          challengeId: challenge.id,
          title: challenge.title,
          topic: challenge.topic,
          difficulty: challenge.difficulty,
          language,
          verdict: result.status,
          passed,
          total,
          pointsEarned: firstAcceptance ? challenge.points : 0,
          timestamp: new Date().toISOString(),
        };

        onSubmissionRecorded(
          challenge,
          submission,
          result.status === "Accepted" ? "Solved" : "Attempted",
        );

        notify(
          result.status === "Accepted"
            ? firstAcceptance
              ? `Accepted! +${challenge.points} points earned.`
              : "Accepted! All test cases passed."
            : `Result: ${result.status}`,
        );
      }
    } catch (err) {
      notify(`Execution error: ${err.message}`);
    } finally {
      setRunningMode("");
    }
  };

  const askAi = async (promptText) => {
    const trimmed = String(promptText || "").trim();
    if (!trimmed || aiThinking) return;
    setShowAi(true);
    setAiThinking(true);
    try {
      const reply = await askCodingAssistant({
        challenge,
        language,
        code,
        lastRun,
        prompt: trimmed,
        hintStep: revealedHints,
      });
      setAiReply(reply);
      setAiQuestion("");
    } finally {
      setAiThinking(false);
    }
  };

  const hints = challenge.hints || [];

  return (
    <div>
      {/* Simple Top Bar */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2">
            <span className="fw-semibold" style={{ color: "var(--navy)" }}>
              {challenge.title}
            </span>
            <StatusBadge
              status={challenge.difficulty}
              variant={CODING_DIFF_VARIANT[challenge.difficulty]}
            />
          </div>
          <div className="small text-muted">
            {challenge.topic} · {challenge.points} pts ·{" "}
            {challenge.estimatedMinutes} min
            {challenge.mode === "assigned" && challenge.deadline
              ? ` · Due ${formatDate(challenge.deadline)}`
              : ""}
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <StatusBadge
            status={challenge.status}
            variant={
              challenge.status === "Solved"
                ? "success"
                : challenge.status === "Attempted"
                  ? "primary"
                  : "neutral"
            }
          />
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={onBack}
          >
            <i className="bi bi-arrow-left me-1" /> Back to challenges
          </button>
        </div>
      </div>

      <div className="row g-3">
        {/* Left: Clean Problem Card */}
        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">Problem</div>
            <div className="card-body">
              <p className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
                {challenge.statement}
              </p>
              <p className="small text-muted mb-3">{challenge.description}</p>

              <div className="small mb-3">
                <div>
                  <strong>Input:</strong> {challenge.inputFormat}
                </div>
                <div>
                  <strong>Output:</strong> {challenge.outputFormat}
                </div>
              </div>

              <div className="detail-label">Examples</div>
              {(challenge.sampleCases || []).map((tc, i) => (
                <div className="sample-case" key={tc.input}>
                  <div className="small font-monospace">
                    <div>
                      <strong>Example {i + 1}:</strong> {tc.input}
                    </div>
                    <div>
                      <strong>Output:</strong> {tc.expected}
                    </div>
                  </div>
                </div>
              ))}

              {challenge.constraints?.length > 0 && (
                <div className="mt-3">
                  <div className="detail-label">Constraints</div>
                  <ul className="small text-muted mb-0 ps-3">
                    {challenge.constraints.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Simple Optional Help Bar */}
              <div className="border-top pt-3 mt-3">
                <div className="d-flex flex-wrap gap-2">
                  {revealedHints < hints.length && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setRevealedHints((n) => n + 1)}
                    >
                      <i className="bi bi-lightbulb me-1" />
                      Show hint ({revealedHints + 1}/{hints.length})
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setShowAi((s) => !s)}
                  >
                    <i className="bi bi-stars me-1" />
                    {showAi ? "Hide AI help" : "AI help"}
                  </button>
                </div>

                {revealedHints > 0 && (
                  <div className="d-flex flex-column gap-2 mt-2">
                    {hints.slice(0, revealedHints).map((h, i) => (
                      <div className="hint-box small" key={h}>
                        <strong>Hint {i + 1}:</strong> {h}
                      </div>
                    ))}
                  </div>
                )}

                {showAi && (
                  <div className="mt-3 p-2 rounded bg-light border">
                    <div className="d-flex flex-wrap gap-1 mb-2">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askAi("Explain the problem")}
                      >
                        Explain problem
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askAi("Explain my error")}
                      >
                        Explain error
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askAi("Suggest improvements")}
                      >
                        Improvements
                      </button>
                    </div>
                    <form
                      className="d-flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        askAi(aiQuestion);
                      }}
                    >
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ask for guidance..."
                        value={aiQuestion}
                        onChange={(e) => setAiQuestion(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={!aiQuestion.trim() || aiThinking}
                      >
                        Ask
                      </button>
                    </form>
                    {aiThinking && (
                      <div className="small text-muted mt-2">Thinking...</div>
                    )}
                    {!aiThinking && aiReply && (
                      <div className="small mt-2 p-2 bg-white rounded border">
                        {aiReply}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Clean Code Editor & Result */}
        <div className="col-lg-7">
          <div className="card">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <select
                className="form-select form-select-sm"
                style={{ width: "auto" }}
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                aria-label="Programming language"
              >
                {challenge.languages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={handleReset}
                  disabled={!!runningMode}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => runOrSubmit("run")}
                  disabled={!!runningMode}
                >
                  {runningMode === "run" ? "Running..." : "Run"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => runOrSubmit("submit")}
                  disabled={!!runningMode}
                >
                  {runningMode === "submit" ? "Submitting..." : "Submit"}
                </button>
              </div>
            </div>

            <div className="card-body p-0">
              <textarea
                className="code-editor-area"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                rows={15}
                aria-label="Code editor"
              />
            </div>

            {lastRun && (
              <div className="card-body border-top">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold">
                    {lastRun.mode === "submit" ? "Submission" : "Sample Run"}
                  </span>
                  <StatusBadge
                    status={lastRun.status}
                    variant={VERDICT_VARIANT[lastRun.status] || "neutral"}
                  />
                </div>

                {lastRun.error && (
                  <div className="alert alert-danger small font-monospace mb-2">
                    {lastRun.error}
                  </div>
                )}

                {(lastRun.results || []).length > 0 && (
                  <div className="d-flex flex-column gap-2">
                    {lastRun.results.map((tc) => (
                      <div
                        key={tc.caseNumber}
                        className={`testcase-row ${tc.passed ? "pass" : "fail"}`}
                      >
                        <div className="d-flex justify-content-between align-items-center small">
                          <strong>Case #{tc.caseNumber}</strong>
                          <StatusBadge
                            status={tc.passed ? "Passed" : "Failed"}
                            variant={tc.passed ? "success" : "danger"}
                          />
                        </div>
                        {!tc.passed && (
                          <div className="small font-monospace mt-1">
                            <div>Input: {tc.input}</div>
                            <div>Expected: {tc.expected}</div>
                            <div>Got: {tc.actual}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
