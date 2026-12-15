import { useEffect, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import ChallengesTab from "./arena/ChallengesTab";
import CompetitionsTab from "./arena/CompetitionsTab";
import LeaderboardTab from "./arena/LeaderboardTab";
import AchievementsTab from "./arena/AchievementsTab";

import {
  getChallenges,
  startChallenge,
  submitChallenge,
  getCompetitions,
  registerForCompetition,
  getLeaderboard,
  getAchievements,
} from "../services/challengeService";
import { isEarned } from "../utils/arenaHelpers";

const TABS = [
  { id: "coding", label: "Coding challenges", icon: "bi-code-slash" },
  { id: "competitions", label: "Technical competitions", icon: "bi-trophy" },
  { id: "aptitude", label: "Aptitude challenges", icon: "bi-lightbulb" },
  { id: "realworld", label: "Real-world problems", icon: "bi-tools" },
  { id: "leaderboard", label: "Leaderboard", icon: "bi-bar-chart-steps" },
  { id: "achievements", label: "Achievements", icon: "bi-award" },
];

export default function PracticalChallengeArena() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [challenges, setChallenges] = useState([]);
  const [competitions, setCompetitions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [tab, setTab] = useState("coding");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getChallenges(),
      getCompetitions(),
      getLeaderboard(),
      getAchievements(),
    ])
      .then(([c, cp, l, a]) => {
        if (!active) return;
        setChallenges(c);
        setCompetitions(cp);
        setLeaderboard(l);
        setAchievements(a);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  const attempt = async (call, success) => {
    try {
      await call();
      setToast(success);
      return true;
    } catch (err) {
      setToast(`Action failed: ${err.message}`);
      return false;
    }
  };

  const handleStart = (c) =>
    attempt(async () => {
      await startChallenge(c.id);
      setChallenges((prev) =>
        prev.map((x) => (x.id === c.id ? { ...x, status: "In Progress" } : x)),
      );
    }, `Started: ${c.title}`);

  const handleSubmit = (c, payload) =>
    attempt(async () => {
      await submitChallenge(c.id, payload);
      setChallenges((prev) =>
        prev.map((x) =>
          x.id === c.id ? { ...x, status: "Completed", completedNow: true } : x,
        ),
      );
    }, `Challenge completed. +${c.points} points`);

  const handleToggleCompetition = (c, register) =>
    attempt(
      async () => {
        await registerForCompetition(c.id);
        setCompetitions((prev) =>
          prev.map((x) =>
            x.id === c.id
              ? {
                  ...x,
                  registered: register,
                  participants: x.participants + (register ? 1 : -1),
                }
              : x,
          ),
        );
      },
      register ? `Registered for ${c.title}` : "Registration withdrawn",
    );

  if (error)
    return (
      <div className="alert alert-danger">
        Could not load the arena: {error}
      </div>
    );

  if (!loaded) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  // Points earned in this session are added to the leaderboard baseline.
  const gained = challenges
    .filter((c) => c.completedNow)
    .reduce((s, c) => s + c.points, 0);
  const solvedNow = challenges.filter((c) => c.completedNow).length;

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
    realWorldDone: challenges.filter(
      (c) => c.category === "Real-world" && c.status === "Completed",
    ).length,
  };
  const earnedBadges = achievements.filter((a) => isEarned(a, ctx));
  const achievementPoints = earnedBadges.reduce((s, a) => s + a.points, 0);
  const completed = challenges.filter((c) => c.status === "Completed").length;
  const registered = competitions.filter(
    (c) => c.status === "Upcoming" && c.registered,
  ).length;

  const countFor = (cat) => challenges.filter((c) => c.category === cat).length;
  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "coding") return { ...t, count: countFor("Coding") };
    if (t.id === "aptitude") return { ...t, count: countFor("Aptitude") };
    if (t.id === "realworld") return { ...t, count: countFor("Real-world") };
    if (t.id === "competitions") return { ...t, count: competitions.length };
    return t;
  });

  const challengeProps = {
    challenges,
    onStart: handleStart,
    onSubmit: handleSubmit,
  };

  return (
    <>
      <PageHeader
        title="Practical Challenge Arena"
        subtitle="Solve challenges, join competitions, climb the leaderboard and earn achievements."
      />

      <MockDataBanner />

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
            value={`${completed}/${challenges.length}`}
            sub={`${registered} competition(s) registered`}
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
        <ChallengesTab
          category="Coding"
          heading="Coding challenges"
          {...challengeProps}
        />
      )}
      {tab === "competitions" && (
        <>
          <CompetitionsTab
            competitions={competitions}
            onToggle={handleToggleCompetition}
          />
          <div className="mt-4">
            <ChallengesTab
              category="Technical"
              heading="Technical challenges"
              {...challengeProps}
            />
          </div>
        </>
      )}
      {tab === "aptitude" && (
        <ChallengesTab
          category="Aptitude"
          heading="Aptitude challenges"
          {...challengeProps}
        />
      )}
      {tab === "realworld" && (
        <ChallengesTab
          category="Real-world"
          heading="Real-world problem solving"
          {...challengeProps}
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
