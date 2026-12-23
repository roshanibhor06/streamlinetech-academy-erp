import { useMemo, useState } from "react";

import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import ProgressBar from "../../components/common/ProgressBar";
import EmptyState from "../../components/common/EmptyState";
import CodingWorkspace from "./CodingWorkspace";
import AptitudeWorkspace from "./AptitudeWorkspace";
import InterviewWorkspace from "./InterviewWorkspace";
import {
  CODING_DIFF_VARIANT,
  VERDICT_VARIANT,
} from "../../utils/arenaHelpers";

import {
  CODING_LANGUAGES,
  DIFFICULTY_LEVELS,
} from "../../data/codingChallenges.mock";
import {
  APTITUDE_CATEGORIES,
  INTERVIEW_CATEGORIES,
} from "../../data/arenaExtraChallenges.mock";
import { getCodingStreak } from "../../services/codingChallengeService";
import { formatDate } from "../../utils/formatters";

const STATUS_VARIANT = {
  Solved: "success",
  Attempted: "primary",
  "Not Started": "neutral",
};

export default function CodingChallengeArena({
  section = "coding",
  heading = "Coding challenges",
  initialRound = null,
  challenges,
  submissions,
  studentId,
  onSubmissionRecorded,
  notify,
}) {
  const [showProgress, setShowProgress] = useState(false);
  const [activeChallengeId, setActiveChallengeId] = useState(null);
  const [languageFilter, setLanguageFilter] = useState("");
  const [interviewRound, setInterviewRound] = useState(initialRound);

  const isAptitude = section === "aptitude";
  const isInterview = section === "interview";
  const filterOptions = isAptitude
    ? APTITUDE_CATEGORIES
    : isInterview
      ? INTERVIEW_CATEGORIES
      : CODING_LANGUAGES;
  const filterLabel = isAptitude ? "Area" : isInterview ? "Round" : "Language";

  const activeChallenge = challenges.find((c) => c.id === activeChallengeId);
  const roundScopedChallenges = useMemo(() => {
    if (!isInterview || !interviewRound || interviewRound === "all") {
      return challenges;
    }
    return challenges.filter((c) => c.languages.includes(interviewRound));
  }, [challenges, isInterview, interviewRound]);

  const topics = useMemo(
    () => [...new Set(roundScopedChallenges.map((c) => c.topic))],
    [roundScopedChallenges],
  );

  const rows = useMemo(
    () =>
      roundScopedChallenges
        .filter((c) => !languageFilter || c.languages.includes(languageFilter))
        .map((c) => ({
          ...c,
          modeLabel: c.mode === "assigned" ? "Assigned" : "Practice",
        })),
    [roundScopedChallenges, languageFilter],
  );

  const solvedList = challenges.filter((c) => c.status === "Solved");
  const attemptedCount = challenges.filter(
    (c) => c.status === "Solved" || c.status === "Attempted",
  ).length;
  const earnedPoints = solvedList.reduce((s, c) => s + c.points, 0);
  const acceptedSubs = submissions.filter(
    (s) => s.verdict === "Accepted",
  ).length;
  const successRate = submissions.length
    ? Math.round((acceptedSubs / submissions.length) * 100)
    : 0;
  const streak = getCodingStreak(submissions);

  const topicStats = useMemo(() => {
    return topics
      .map((topic) => {
        const group = challenges.filter((c) => c.topic === topic);
        const solved = group.filter((c) => c.status === "Solved").length;
        const pct = group.length
          ? Math.round((solved / group.length) * 100)
          : 0;
        return { topic, total: group.length, solved, pct };
      })
      .sort((a, b) => a.pct - b.pct);
  }, [challenges, topics]);

  const recommendations = useMemo(() => {
    return topicStats
      .filter((t) => t.pct < 100)
      .flatMap((t) =>
        challenges.filter((c) => c.topic === t.topic && c.status !== "Solved"),
      )
      .slice(0, 3);
  }, [challenges, topicStats]);

  if (activeChallenge) {
    const Workspace = isAptitude
      ? AptitudeWorkspace
      : isInterview
        ? InterviewWorkspace
        : CodingWorkspace;
    return (
      <Workspace
        challenge={activeChallenge}
        studentId={studentId}
        onBack={() => setActiveChallengeId(null)}
        onSubmissionRecorded={(ch, sub, nextStatus) =>
          onSubmissionRecorded(section, ch, sub, nextStatus)
        }
        notify={notify}
      />
    );
  }

  if (showProgress) {
    return (
      <>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            My progress · {heading}
          </div>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setShowProgress(false)}
          >
            <i className="bi bi-arrow-left me-1" /> Back to list
          </button>
        </div>

        <div className="row g-3">
          <div className="col-12">
            <div className="card">
              <div className="card-body d-flex flex-wrap justify-content-around text-center gap-3">
                <div>
                  <div
                    className="fs-4 fw-bold"
                    style={{ color: "var(--navy)" }}
                  >
                    {solvedList.length}/{challenges.length}
                  </div>
                  <div className="small text-muted">
                    Solved ({attemptedCount} attempted)
                  </div>
                </div>
                <div>
                  <div className="fs-4 fw-bold text-primary">
                    {successRate}%
                  </div>
                  <div className="small text-muted">Success rate</div>
                </div>
                <div>
                  <div className="fs-4 fw-bold text-success">
                    {earnedPoints}
                  </div>
                  <div className="small text-muted">Points earned</div>
                </div>
                <div>
                  <div className="fs-4 fw-bold text-warning">
                    {streak} days
                  </div>
                  <div className="small text-muted">Practice streak</div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card h-100">
              <div className="card-header">Topics &amp; recommended next</div>
              <div className="card-body">
                {topicStats.map((t) => (
                  <div className="mb-2" key={t.topic}>
                    <div className="d-flex justify-content-between small mb-1">
                      <span>{t.topic}</span>
                      <span className="text-muted">
                        {t.solved}/{t.total}
                      </span>
                    </div>
                    <ProgressBar
                      value={t.pct}
                      showValue={false}
                      height={6}
                      color={t.pct >= 80 ? "success" : "primary"}
                    />
                  </div>
                ))}

                {recommendations.length > 0 && (
                  <div className="border-top pt-3 mt-3">
                    <div className="small fw-semibold text-muted mb-2">
                      Recommended practice
                    </div>
                    <div className="d-flex flex-column gap-2">
                      {recommendations.map((c) => (
                        <div
                          key={c.id}
                          className="d-flex justify-content-between align-items-center gap-2 small"
                        >
                          <span>
                            <strong>{c.title}</strong> ({c.topic})
                          </span>
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => setActiveChallengeId(c.id)}
                          >
                            Solve
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card h-100">
              <div className="card-header">Recent submissions</div>
              <div className="card-body">
                {submissions.length === 0 ? (
                  <EmptyState
                    icon="bi-code-slash"
                    title="No submissions yet"
                    text="Complete a challenge to see your history here."
                  />
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {submissions.slice(0, 6).map((s) => (
                      <div
                        key={s.id}
                        className="d-flex justify-content-between align-items-center small border-bottom pb-2"
                      >
                        <div>
                          <div className="fw-semibold">{s.title}</div>
                          <div className="text-muted">
                            {s.language} · {s.passed}/{s.total} passed
                          </div>
                        </div>
                        <StatusBadge
                          status={s.verdict}
                          variant={VERDICT_VARIANT[s.verdict] || "neutral"}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (isInterview && !interviewRound && !showProgress) {
    const hrList = challenges.filter((c) => c.languages.includes("HR Round"));
    const hrSolved = hrList.filter((c) => c.status === "Solved").length;
    const techList = challenges.filter((c) =>
      c.languages.includes("Technical Round"),
    );
    const techSolved = techList.filter((c) => c.status === "Solved").length;

    return (
      <>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <div className="fw-semibold" style={{ color: "var(--navy)" }}>
              Choose your interview round
            </div>
            <div className="small text-muted">
              Select HR or Technical questions to practice with AI guidance.
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => setInterviewRound("all")}
            >
              View all ({challenges.length})
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowProgress(true)}
            >
              My progress
            </button>
          </div>
        </div>

        <div className="row g-3">
          <div className="col-md-6">
            <div className="card h-100">
              <div className="card-body d-flex flex-column justify-content-between gap-3">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div
                      className="fw-semibold fs-6"
                      style={{ color: "var(--navy)" }}
                    >
                      <i className="bi bi-people text-primary me-2" />
                      HR Round Questions
                    </div>
                    <StatusBadge
                      status={`${hrSolved}/${hrList.length} solved`}
                      variant={hrSolved === hrList.length ? "success" : "neutral"}
                    />
                  </div>
                  <p className="small text-muted mb-0">
                    Self-introduction, strengths &amp; weaknesses, STAR teamwork
                    stories, handling feedback, company fit, and salary
                    readiness.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setLanguageFilter("");
                      setInterviewRound("HR Round");
                    }}
                  >
                    Start HR Round ({hrList.length} questions)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-6">
            <div className="card h-100">
              <div className="card-body d-flex flex-column justify-content-between gap-3">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div
                      className="fw-semibold fs-6"
                      style={{ color: "var(--navy)" }}
                    >
                      <i className="bi bi-code-square text-primary me-2" />
                      Technical Round Questions
                    </div>
                    <StatusBadge
                      status={`${techSolved}/${techList.length} solved`}
                      variant={
                        techSolved === techList.length ? "success" : "neutral"
                      }
                    />
                  </div>
                  <p className="small text-muted mb-0">
                    Python &amp; OOP, SQL queries &amp; indexing, JavaScript
                    async, React hooks &amp; lifecycle, and secure REST API
                    design.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setLanguageFilter("");
                      setInterviewRound("Technical Round");
                    }}
                  >
                    Start Technical Round ({techList.length} questions)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const columns = [
    {
      key: "title",
      label: "Challenge",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">
            {r.topic} · {r.modeLabel}
            {r.mode === "assigned" && r.deadline
              ? ` (Due ${formatDate(r.deadline)})`
              : ""}
          </div>
        </div>
      ),
    },
    {
      key: "difficulty",
      label: "Level",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.difficulty}
          variant={CODING_DIFF_VARIANT[r.difficulty]}
        />
      ),
    },
    {
      key: "points",
      label: "Points",
      sortable: true,
      render: (r) => (
        <div>
          <span>{r.points} pts</span>
          <div className="small text-muted">{r.estimatedMinutes} min</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={STATUS_VARIANT[r.status] || "neutral"}
        />
      ),
    },
  ];

  return (
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="fw-semibold" style={{ color: "var(--navy)" }}>
          {isInterview && interviewRound && interviewRound !== "all"
            ? `${heading} · ${interviewRound}`
            : heading}
        </div>
        <div className="d-flex align-items-center flex-wrap gap-2">
          <span className="small text-muted me-1">
            {solvedList.length} of {challenges.length} solved · {earnedPoints}{" "}
            pts · {streak}d streak
          </span>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setShowProgress(true)}
          >
            My progress
          </button>
          {isInterview && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setInterviewRound(null)}
            >
              <i className="bi bi-arrow-left-right me-1" /> Change round
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={rows}
            searchKeys={["title", "topic", "statement"]}
            filters={[
              {
                key: "difficulty",
                label: "Level",
                options: DIFFICULTY_LEVELS,
              },
              {
                key: "modeLabel",
                label: "Mode",
                options: ["Practice", "Assigned"],
              },
              {
                key: "topic",
                label: "Topic",
                options: topics,
              },
              {
                key: "status",
                label: "Status",
                options: ["Solved", "Attempted", "Not Started"],
              },
            ]}
            toolbar={
              isInterview && interviewRound && interviewRound !== "all" ? (
                <div className="btn-group btn-group-sm" role="group">
                  {["HR Round", "Technical Round", "all"].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`btn ${
                        interviewRound === opt
                          ? "btn-primary"
                          : "btn-outline-primary"
                      }`}
                      onClick={() => setInterviewRound(opt)}
                    >
                      {opt === "all" ? "All" : opt.replace(" Round", "")}
                    </button>
                  ))}
                </div>
              ) : (
                <select
                  className="form-select form-select-sm"
                  style={{ width: "auto" }}
                  value={languageFilter}
                  onChange={(e) => setLanguageFilter(e.target.value)}
                  aria-label={`Filter by ${filterLabel.toLowerCase()}`}
                >
                  <option value="">{filterLabel}: All</option>
                  {filterOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )
            }
            pageSize={8}
            emptyTitle="No challenges found"
            emptyText="Try changing your search or filters."
            actions={(row) => (
              <button
                type="button"
                className={`btn btn-sm ${
                  row.status === "Solved"
                    ? "btn-outline-primary"
                    : "btn-primary"
                }`}
                onClick={() => setActiveChallengeId(row.id)}
              >
                {row.status === "Solved"
                  ? "Review"
                  : row.status === "Attempted"
                    ? "Continue"
                    : isInterview
                      ? "Practice"
                      : "Solve"}
              </button>
            )}
          />
        </div>
      </div>
    </>
  );
}
