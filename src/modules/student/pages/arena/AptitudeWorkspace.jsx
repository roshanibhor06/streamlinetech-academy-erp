import { useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";
import { formatDate } from "../../utils/formatters";
import {
  CODING_DIFF_VARIANT,
  VERDICT_VARIANT,
} from "../../utils/arenaHelpers";
import {
  askCodingAssistant,
  evaluateAptitudeChallenge,
} from "../../services/codingChallengeService";

const LETTERS = ["A", "B", "C", "D"];

export default function AptitudeWorkspace({
  challenge,
  studentId,
  onBack,
  onSubmissionRecorded,
  notify,
}) {
  const [answers, setAnswers] = useState({});
  const [revealedHints, setRevealedHints] = useState(0);
  const [showAi, setShowAi] = useState(false);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [runningMode, setRunningMode] = useState("");
  const [lastRun, setLastRun] = useState(null);

  const questions = challenge.questions || [];
  const answeredCount = Object.keys(answers).length;
  const hints = challenge.hints || [];

  const handleReset = () => {
    setAnswers({});
    setLastRun(null);
    notify("Answers cleared.");
  };

  const runOrSubmit = async (mode) => {
    if (mode === "submit" && answeredCount < questions.length) {
      notify(
        `Please answer all ${questions.length} questions before submitting.`,
      );
      return;
    }

    setRunningMode(mode);
    try {
      const result = await evaluateAptitudeChallenge({
        challenge,
        answers,
        mode,
        studentId,
      });
      setLastRun({ ...result, mode });

      if (mode === "submit") {
        const firstAcceptance =
          result.status === "Accepted" && challenge.status !== "Solved";
        const submission = {
          id: `ap-sub-${Date.now()}`,
          challengeId: challenge.id,
          title: challenge.title,
          topic: challenge.topic,
          difficulty: challenge.difficulty,
          language: challenge.languages?.[0] || "Aptitude",
          verdict: result.status,
          passed: result.correct,
          total: result.total,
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
              ? `Passed (${result.percent}%)! +${challenge.points} points earned.`
              : `Passed (${result.percent}%).`
            : `Scored ${result.percent}% (Pass mark: ${result.threshold}%).`,
        );
      }
    } catch (err) {
      notify(`Evaluation error: ${err.message}`);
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
        language: challenge.languages?.[0] || "Aptitude",
        code: "",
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
        {/* Left: Clean Brief + Optional Hints / AI Help */}
        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">Instructions &amp; Key Concepts</div>
            <div className="card-body">
              <p className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
                {challenge.statement}
              </p>
              <p className="small text-muted mb-3">{challenge.description}</p>

              <div className="small mb-3">
                <div>
                  <strong>Format:</strong> {challenge.inputFormat}
                </div>
                <div>
                  <strong>Requirement:</strong> {challenge.outputFormat}
                </div>
              </div>

              {challenge.constraints?.length > 0 && (
                <div className="mb-3">
                  <div className="detail-label">Key Formulas &amp; Tips</div>
                  <ul className="small text-muted mb-0 ps-3">
                    {challenge.constraints.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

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
                        Explain topic
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askAi("Explain my error")}
                      >
                        Check mistake
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askAi("Suggest improvements")}
                      >
                        Speed tips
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
                        placeholder="Ask for step-by-step help..."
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

        {/* Right: Clean Question List & Evaluation */}
        <div className="col-lg-7">
          <div className="card">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="small fw-semibold">
                {answeredCount} of {questions.length} answered
              </span>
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
                  disabled={!!runningMode || answeredCount === 0}
                >
                  {runningMode === "run" ? "Checking..." : "Check"}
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

            <div className="card-body d-flex flex-column gap-3">
              {questions.map((q, qIdx) => (
                <div key={q.id} className="border rounded p-3">
                  <div
                    className="fw-semibold small mb-2"
                    style={{ color: "var(--navy)" }}
                  >
                    {qIdx + 1}. {q.text}
                  </div>
                  <div className="d-flex flex-column gap-1">
                    {q.options.map((opt, optIdx) => (
                      <button
                        type="button"
                        key={opt}
                        className={`quiz-option py-2 px-3 ${
                          answers[q.id] === optIdx ? "selected" : ""
                        }`}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                      >
                        <span className="quiz-letter">{LETTERS[optIdx]}</span>
                        <span className="small">{opt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {lastRun && (
              <div className="card-body border-top">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold">
                    Score: {lastRun.correct}/{lastRun.total} ({lastRun.percent}
                    %) · Pass mark: {lastRun.threshold}%
                  </span>
                  <StatusBadge
                    status={lastRun.status}
                    variant={VERDICT_VARIANT[lastRun.status] || "neutral"}
                  />
                </div>
                <div className="d-flex flex-column gap-2">
                  {lastRun.results
                    .filter((r) => r.answered)
                    .map((r) => (
                      <div
                        key={r.questionId}
                        className={`testcase-row ${r.passed ? "pass" : "fail"}`}
                      >
                        <div className="d-flex justify-content-between align-items-center small">
                          <strong>Question #{r.caseNumber}</strong>
                          <StatusBadge
                            status={r.passed ? "Correct" : "Incorrect"}
                            variant={r.passed ? "success" : "danger"}
                          />
                        </div>
                        {!r.passed && r.explanation && (
                          <div className="small text-muted mt-1">
                            {r.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
