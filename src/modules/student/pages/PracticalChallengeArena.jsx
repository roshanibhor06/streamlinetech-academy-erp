import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import CodingChallengeArena from "./arena/CodingChallengeArena";
import LeaderboardTab from "./arena/LeaderboardTab";
import AchievementsTab from "./arena/AchievementsTab";

import { getLeaderboard, getAchievements } from "../services/challengeService";
import {
  getPublishedChallengesBySection,
  getSavedSubmissionsBySection,
  saveSectionSubmission,
} from "../services/codingChallengeService";
import { useStudent } from "../context/StudentContext";
import { isEarned } from "../utils/arenaHelpers";

const TABS = [
  { id: "coding", label: "Coding challenges", icon: "bi-code-slash" },
  { id: "aptitude", label: "Aptitude challenges", icon: "bi-lightbulb" },
  { id: "interview", label: "Interview prep", icon: "bi-chat-dots" },
  { id: "leaderboard", label: "Leaderboard", icon: "bi-bar-chart-steps" },
  { id: "achievements", label: "Achievements", icon: "bi-award" },
];

export default function PracticalChallengeArena() {
  const { student } = useStudent();
  const studentId = student?.id || "STL-2026-0142";
  const [searchParams] = useSearchParams();
  const initialTab = TABS.some((t) => t.id === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "coding";
  const initialRound = searchParams.get("round") || null;

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [sectionChallenges, setSectionChallenges] = useState({
    coding: [],
    aptitude: [],
    interview: [],
  });
  const [sectionSubmissions, setSectionSubmissions] = useState({
    coding: [],
    aptitude: [],
    interview: [],
  });
  const [leaderboard, setLeaderboard] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [tab, setTab] = useState(initialTab);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getPublishedChallengesBySection("coding", studentId),
      getPublishedChallengesBySection("aptitude", studentId),
      getPublishedChallengesBySection("interview", studentId),
      getLeaderboard(),
      getAchievements(),
    ])
      .then(([coding, aptitude, interview, l, a]) => {
        if (!active) return;
        setSectionChallenges({ coding, aptitude, interview });
        setSectionSubmissions({
          coding: getSavedSubmissionsBySection("coding", studentId),
          aptitude: getSavedSubmissionsBySection("aptitude", studentId),
          interview: getSavedSubmissionsBySection("interview", studentId),
        });
        setLeaderboard(l);
        setAchievements(a);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [studentId]);

  const handleSectionSubmission = (
    section,
    challenge,
    submission,
    nextStatus,
  ) => {
    const { submissions: updatedSubs, nextStatus: resolvedStatus } =
      saveSectionSubmission(section, studentId, submission, nextStatus);

    setSectionSubmissions((prev) => ({
      ...prev,
      [section]: updatedSubs,
    }));
    setSectionChallenges((prev) => ({
      ...prev,
      [section]: prev[section].map((c) => {
        if (c.id !== challenge.id) return c;
        const newlySolved =
          submission.verdict === "Accepted" && c.status !== "Solved";
        return {
          ...c,
          status: resolvedStatus,
          lastAttemptDate: submission.timestamp.slice(0, 10),
          completedNow: c.completedNow || newlySolved,
        };
      }),
    }));
  };

  if (error) {
    return (
      <div className="alert alert-danger">
        Could not load the arena: {error}
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const allChallenges = [
    ...sectionChallenges.coding,
    ...sectionChallenges.aptitude,
    ...sectionChallenges.interview,
  ];
  const gained = allChallenges
    .filter((c) => c.completedNow)
    .reduce((s, c) => s + c.points, 0);
  const solvedNow = allChallenges.filter((c) => c.completedNow).length;

  const board = leaderboard
    .map((l) =>
      l.isCurrent
        ? { ...l, points: l.points + gained, solved: l.solved + solvedNow }
        : l,
    )
    .sort((a, b) => b.points - a.points)
    .map((l, i) => ({ ...l, rank: i + 1 }));
  const me = board.find((b) => b.isCurrent);

  const ctx = {
    rank: me ? me.rank : board.length,
    interviewDone: sectionChallenges.interview.filter(
      (c) => c.status === "Solved",
    ).length,
  };
  const earnedBadges = achievements.filter((a) => isEarned(a, ctx));
  const achievementPoints = earnedBadges.reduce((s, a) => s + a.points, 0);
  const completed = allChallenges.filter((c) => c.status === "Solved").length;
  const totalChallengesCount = allChallenges.length;

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "coding")
      return { ...t, count: sectionChallenges.coding.length };
    if (t.id === "aptitude")
      return { ...t, count: sectionChallenges.aptitude.length };
    if (t.id === "interview")
      return { ...t, count: sectionChallenges.interview.length };
    return t;
  });

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-stars"
            label="Arena points"
            value={me ? me.points : 0}
            sub={
              gained
                ? `+${gained} this session`
                : "Complete challenges to earn more"
            }
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-bar-chart-steps"
            label="Leaderboard rank"
            value={`#${me ? me.rank : "-"}`}
            sub={`of ${board.length} students`}
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-check2-circle"
            label="Challenges done"
            value={`${completed}/${totalChallengesCount}`}
            sub={`${Math.max(0, totalChallengesCount - completed)} remaining`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-award"
            label="Achievement points"
            value={achievementPoints}
            sub={`${earnedBadges.length} badges earned`}
            color="warning"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "coding" && (
        <CodingChallengeArena
          section="coding"
          heading="Coding challenges"
          challenges={sectionChallenges.coding}
          submissions={sectionSubmissions.coding}
          studentId={studentId}
          onSubmissionRecorded={handleSectionSubmission}
          notify={setToast}
        />
      )}
      {tab === "aptitude" && (
        <CodingChallengeArena
          section="aptitude"
          heading="Aptitude challenges"
          challenges={sectionChallenges.aptitude}
          submissions={sectionSubmissions.aptitude}
          studentId={studentId}
          onSubmissionRecorded={handleSectionSubmission}
          notify={setToast}
        />
      )}
      {tab === "interview" && (
        <CodingChallengeArena
          key={initialRound || "all"}
          section="interview"
          heading="Interview prep"
          initialRound={initialRound}
          challenges={sectionChallenges.interview}
          submissions={sectionSubmissions.interview}
          studentId={studentId}
          onSubmissionRecorded={handleSectionSubmission}
          notify={setToast}
        />
      )}
      {tab === "leaderboard" && <LeaderboardTab board={board} />}
      {tab === "achievements" && (
        <AchievementsTab achievements={achievements} ctx={ctx} />
      )}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
