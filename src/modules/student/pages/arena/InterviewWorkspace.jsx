import { useEffect, useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";
import { formatDate } from "../../utils/formatters";
import {
  CODING_DIFF_VARIANT,
  VERDICT_VARIANT,
} from "../../utils/arenaHelpers";
import {
  askInterviewCoach,
  evaluateInterviewAnswer,
  loadDraftCode,
  saveDraftCode,
} from "../../services/codingChallengeService";

export default function InterviewWorkspace({
  challenge,
  studentId,
  onBack,
  onSubmissionRecorded,
  notify,
}) {
  const [answer, setAnswer] = useState(() =>
    loadDraftCode(studentId, challenge.id, "interview", ""),
  );
  const [revealedHints, setRevealedHints] = useState(0);
  const [showAi, setShowAi] = useState(false);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [runningMode, setRunningMode] = useState("");
  const [lastReview, setLastReview] = useState(null);

  useEffect(() => {
    saveDraftCode(studentId, challenge.id, "interview", answer);
  }, [studentId, challenge.id, answer]);

  const hints = challenge.hints || [];
  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  const handleReset = () => {
    setAnswer("");
    saveDraftCode(studentId, challenge.id, "interview", "");
    setLastReview(null);
    notify("Answer cleared.");
  };

  const evaluateOrSubmit = async (mode) => {
    if (!answer.trim()) {
      notify("Write your interview answer before checking or submitting.");
      return;
    }

    setRunningMode(mode);
    try {
      const result = await evaluateInterviewAnswer({
        challenge,
        answer,
        mode,
        studentId,
      });
      setLastReview({ ...result, mode });

      if (mode === "submit") {
        const firstAcceptance =
          result.status === "Accepted" && challenge.status !== "Solved";
        const submission = {
          id: `iv-sub-${Date.now()}`,
          challengeId: challenge.id,
          title: challenge.title,
          topic: challenge.topic,
          difficulty: challenge.difficulty,
          language: challenge.languages?.[0] || "Interview",
          verdict: result.status,
          passed: result.covered,
          total: result.total,
          pointsEarned: firstAcceptance ? challenge.points : 0,
          answerText: answer.trim(),
          identifiedSoftSkills: result.identifiedSoftSkills || [],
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
              ? `Great answer! +${challenge.points} points earned.`
              : `Great answer! (${result.covered}/${result.total} points covered)`
            : "Needs a bit more detail — review the missing points below.",
        );
      }
    } catch (err) {
      notify(`Evaluation error: ${err.message}`);
    } finally {
      setRunningMode("");
    }
  };

  const askCoach = async (promptText) => {
    const trimmed = String(promptText || "").trim();
    if (!trimmed || aiThinking) return;
    setShowAi(true);
    setAiThinking(true);
    try {
      const reply = await askInterviewCoach({
        challenge,
        answer,
        lastReview,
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
            <i className="bi bi-arrow-left me-1" /> Back to questions
          </button>
        </div>
      </div>

      <div className="row g-3">
        {/* Left: Interview Question & AI Coach */}
        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">Interview Question</div>
            <div className="card-body">
              <p className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
                {challenge.statement}
              </p>
              <p className="small text-muted mb-3">{challenge.description}</p>

              {challenge.constraints?.length > 0 && (
                <div className="mb-3">
                  <div className="detail-label">What Interviewers Expect</div>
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
                    {showAi ? "Hide AI coach" : "AI coach"}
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
                        onClick={() => askCoach("Structure my answer")}
                      >
                        Structure answer
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askCoach("Review my draft")}
                      >
                        Review draft
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => askCoach("Ask follow-up question")}
                      >
                        Follow-up
                      </button>
                    </div>
                    <form
                      className="d-flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        askCoach(aiQuestion);
                      }}
                    >
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ask AI interview coach..."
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

        {/* Right: Answer Editor & AI Review */}
        <div className="col-lg-7">
          <div className="card">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="small text-muted">
                {wordCount} word{wordCount === 1 ? "" : "s"} · auto-saved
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
                  onClick={() => evaluateOrSubmit("run")}
                  disabled={!!runningMode}
                >
                  {runningMode === "run" ? "Checking..." : "Get AI Feedback"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => evaluateOrSubmit("submit")}
                  disabled={!!runningMode}
                >
                  {runningMode === "submit" ? "Submitting..." : "Submit"}
                </button>
              </div>
            </div>

            <div className="card-body">
              <textarea
                className="form-control"
                rows={10}
                placeholder="Write your interview answer here (focus on clarity, key concepts, and a practical example)..."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
            </div>

            {lastReview && (
              <div className="card-body border-top">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold">
                    AI Review · {lastReview.covered}/{lastReview.total} key
                    points ({lastReview.percent}%)
                  </span>
                  <StatusBadge
                    status={
                      lastReview.status === "Accepted"
                        ? "Ready"
                        : "Needs Work"
                    }
                    variant={VERDICT_VARIANT[lastReview.status] || "warning"}
                  />
                </div>

                <div className="alert alert-info small mb-3">
                  {lastReview.aiSummary}
                </div>

                {lastReview.identifiedSoftSkills?.length > 0 && (
                  <div className="mb-3 p-2 rounded bg-light border d-flex flex-wrap align-items-center gap-2">
                    <span className="small fw-semibold text-muted">
                      Soft skills identified from your answer:
                    </span>
                    {lastReview.identifiedSoftSkills.map((sk) => (
                      <StatusBadge key={sk} status={sk} variant="primary" />
                    ))}
                  </div>
                )}

                <div className="d-flex flex-column gap-2">
                  {(lastReview.results || []).map((r) => (
                    <div
                      key={r.caseNumber}
                      className={`testcase-row ${r.passed ? "pass" : "fail"}`}
                    >
                      <div className="d-flex justify-content-between align-items-center small">
                        <span>{r.label}</span>
                        <StatusBadge
                          status={r.passed ? "Covered" : "Missing"}
                          variant={r.passed ? "success" : "warning"}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {lastReview.mode === "submit" && challenge.sampleAnswer && (
                  <div className="mt-3 p-3 rounded bg-light border">
                    <div className="detail-label">Sample Strong Answer</div>
                    <div className="small mb-2">{challenge.sampleAnswer}</div>
                    {challenge.followUp && (
                      <div className="small text-muted">
                        <strong>Practice Follow-up:</strong>{" "}
                        {challenge.followUp}
                      </div>
                    )}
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
