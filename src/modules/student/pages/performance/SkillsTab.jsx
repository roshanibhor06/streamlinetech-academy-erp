import { useState } from "react";
import { Link } from "react-router-dom";

import ProgressBar from "../../components/common/ProgressBar";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import ProgressRing from "../../components/charts/ProgressRing";

import {
  average,
  LEVEL_VARIANT,
  skillColor,
  skillLevel,
} from "../../utils/performanceHelpers";

const LEVELS = ["Advanced", "Intermediate", "Beginner", "Novice"];

// Technical & Soft skill progress is derived automatically from Practical Challenge Arena activity.
export default function SkillsTab({ kind, skills, arenaSummary }) {
  const technical = kind === "technical";
  const noun = technical ? "technical skill" : "soft skill";

  const [category, setCategory] = useState("");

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
              Across {skills.length} skills · Synced with Challenge Arena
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
                Solve challenges in the Practical Challenge Arena to build skills.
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
              Your three lowest skills. Solving related Coding, Aptitude, and
              Interview Prep challenges automatically boosts these scores.
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        <div className="card mb-3">
          <div className="card-body d-flex flex-wrap align-items-center justify-between gap-3">
            <div>
              <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                <i className="bi bi-trophy me-2 text-primary" />
                Live Practical Challenge Arena Integration
              </div>
              <div className="small text-muted mt-1">
                {arenaSummary
                  ? `Coding: ${arenaSummary.codingSolved}/${arenaSummary.codingTotal} · Aptitude: ${arenaSummary.aptitudeSolved}/${arenaSummary.aptitudeTotal} · Interview Prep: ${arenaSummary.interviewSolved}/${arenaSummary.interviewTotal} solved (${arenaSummary.totalPoints} pts)`
                  : "Skill levels update automatically as you solve Arena challenges."}
              </div>
            </div>
            <Link to="/challenge-arena" className="btn btn-primary btn-sm">
              <i className="bi bi-lightning-charge me-1" />
              Practice in Arena
            </Link>
          </div>
        </div>

        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>{technical ? "Technical skills" : "Soft skills"}</span>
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
          </div>
          <div className="card-body">
            {list.length === 0 ? (
              <EmptyState
                icon="bi-lightning"
                title={`No ${noun}s`}
                text={`Complete challenges in the Practical Challenge Arena to build your ${noun} progress.`}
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
                      {typeof s.totalCount === "number" && (
                        <span className="small text-muted ms-2">
                          <i className="bi bi-activity text-primary me-1" />
                          Arena: {s.solvedCount}/{s.totalCount} solved
                        </span>
                      )}
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="small fw-semibold text-muted">
                        {s.level}%
                      </span>
                      <StatusBadge
                        status={skillLevel(s.level)}
                        variant={LEVEL_VARIANT[skillLevel(s.level)]}
                      />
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
              {technical ? "Technical" : "Soft"} skill levels and progress are
              updated automatically from your Practical Challenge Arena
              submissions — no separate skill tests required.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
