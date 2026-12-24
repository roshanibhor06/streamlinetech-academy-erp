import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import EmptyState from "../components/common/EmptyState";
import Toast from "../components/common/Toast";

import ProjectsTab from "./projects/ProjectsTab";
import TeamTab from "./projects/TeamTab";
import TasksTab from "./projects/TasksTab";
import ContributionsTab from "./projects/ContributionsTab";
import GithubTab from "./projects/GithubTab";
import SubmissionTab from "./projects/SubmissionTab";
import ReviewTab from "./projects/ReviewTab";
import PortfolioTab from "./projects/PortfolioTab";

import {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  getTeamMembers,
  getTasks,
  saveTask,
  getCommits,
  getPullRequests,
  getProjectDocuments,
  uploadProjectDocument,
} from "../services/projectService";
import { useStudent } from "../context/StudentContext";
import {
  getSavedProjectSnapshot,
  saveProjectSnapshot,
} from "../services/codingChallengeService";
import {
  computeContributions,
  isSubmitted,
  teamOf,
  todayISO,
} from "../utils/projectHelpers";
import {
  ERP_SYNC_EVENT,
  loadErpSyncState,
  submitSyncedProjectForReview,
} from "../../../utils/erpSyncStore";

const TABS = [
  { id: "projects", label: "Projects", icon: "bi-folder2" },
  { id: "team", label: "Team", icon: "bi-people" },
  { id: "tasks", label: "Tasks", icon: "bi-kanban" },
  { id: "contributions", label: "Contributions", icon: "bi-bar-chart" },
  { id: "github", label: "GitHub", icon: "bi-github" },
  { id: "submission", label: "Submission", icon: "bi-cloud-upload" },
  { id: "review", label: "Review", icon: "bi-chat-square-text" },
  { id: "portfolio", label: "Portfolio", icon: "bi-award" },
];

export default function ProjectManagement() {
  const { student } = useStudent();
  const [searchParams] = useSearchParams();
  const initialTab = TABS.some((t) => t.id === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "projects";

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [commits, setCommits] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [docs, setDocs] = useState([]);
  const [notes, setNotes] = useState([]);
  const [tab, setTab] = useState(initialTab);
  const [selectedId, setSelectedId] = useState("");
  const [toast, setToast] = useState("");

  const applySyncedProjectReviews = (list) => {
    const reviews = loadErpSyncState().projectReviews || [];
    if (!reviews.length) return list;
    return list.map((p) => {
      const match = reviews.find(
        (r) =>
          (r.projectId && r.projectId === p.id) ||
          (r.title && r.title.toLowerCase() === String(p.title || "").toLowerCase()),
      );
      if (!match) return p;
      const reviewStatus =
        match.status === "Verified"
          ? "Approved"
          : match.status === "Needs Revision"
            ? "Changes Requested"
            : "Under Review";
      return {
        ...p,
        verified: match.status === "Verified" || p.verified,
        status: match.status === "Verified" ? "Completed" : p.status,
        review: {
          ...p.review,
          status: reviewStatus,
          feedback: match.feedback ?? p.review?.feedback ?? "",
          reviewedOn: match.reviewedOn || p.review?.reviewedOn || null,
        },
      };
    });
  };

  useEffect(() => {
    let active = true;
    const saved = getSavedProjectSnapshot(student?.id);
    Promise.all([
      getProjects(),
      getTeamMembers(),
      getTasks(),
      getCommits(),
      getPullRequests(),
      getProjectDocuments(),
    ])
      .then(([p, m, t, c, pr, d]) => {
        if (!active) return;
        const resolvedProjects = applySyncedProjectReviews(
          saved?.projects?.length ? saved.projects : p,
        );
        setProjects(resolvedProjects);
        setMembers(saved?.members?.length ? saved.members : m);
        setTasks(saved?.tasks?.length ? saved.tasks : t);
        setCommits(saved?.commits?.length ? saved.commits : c);
        setPullRequests(saved?.pullRequests?.length ? saved.pullRequests : pr);
        setDocs(saved?.docs?.length ? saved.docs : d);
        setSelectedId(resolvedProjects[0] ? resolvedProjects[0].id : "");
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));

    const refreshReviews = () => {
      setProjects((prev) => applySyncedProjectReviews(prev));
    };
    window.addEventListener(ERP_SYNC_EVENT, refreshReviews);
    window.addEventListener("storage", refreshReviews);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, refreshReviews);
      window.removeEventListener("storage", refreshReviews);
    };
  }, [student?.id]);

  const syncProjects = (overrides = {}) => {
    if (!student?.id) return;
    saveProjectSnapshot(student.id, {
      projects: overrides.projects || projects,
      members: overrides.members || members,
      tasks: overrides.tasks || tasks,
      commits: overrides.commits || commits,
      pullRequests: overrides.pullRequests || pullRequests,
      docs: overrides.docs || docs,
    });
  };

  // Runs a service call, shows a message, and reports success or failure.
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

  /* ---------- handlers ---------- */
  const me = members.find((m) => student && m.studentId === student.id);

  const handleSaveProject = (data, id) =>
    id
      ? attempt(async () => {
          await updateProject(id, data);
          const nextProjects = projects.map((p) =>
            p.id === id ? { ...p, ...data } : p,
          );
          setProjects(nextProjects);
          syncProjects({ projects: nextProjects });
        }, "Project updated")
      : attempt(async () => {
          await createProject(data);
          const created = {
            ...data,
            id: `p${Date.now()}`,
            status: "In Progress",
            progress: 0,
            teamIds: me ? [me.id] : [],
            roles: me ? { [me.id]: "Team Lead" } : {},
            trainer: "To be assigned",
            review: { status: "Not Submitted", feedback: "", reviewedOn: null },
            verified: false,
          };
          const nextProjects = [created, ...projects];
          setProjects(nextProjects);
          setSelectedId(created.id);
          syncProjects({ projects: nextProjects });
        }, "Project created");

  const handleDeleteProject = (id) =>
    attempt(async () => {
      await deleteProject(id);
      const nextProjects = projects.filter((p) => p.id !== id);
      const nextTasks = tasks.filter((t) => t.projectId !== id);
      const nextCommits = commits.filter((c) => c.projectId !== id);
      const nextPRs = pullRequests.filter((p) => p.projectId !== id);
      const nextDocs = docs.filter((d) => d.projectId !== id);
      setProjects(nextProjects);
      setTasks(nextTasks);
      setCommits(nextCommits);
      setPullRequests(nextPRs);
      setDocs(nextDocs);
      syncProjects({
        projects: nextProjects,
        tasks: nextTasks,
        commits: nextCommits,
        pullRequests: nextPRs,
        docs: nextDocs,
      });
    }, "Project deleted");

  const handleSaveTask = (task, isNew) =>
    attempt(
      async () => {
        await saveTask(task);
        const nextTasks = isNew
          ? [task, ...tasks]
          : tasks.map((t) => (t.id === task.id ? task : t));
        setTasks(nextTasks);
        syncProjects({ tasks: nextTasks });
      },
      isNew ? "Task added" : "Task updated",
    );

  const handleMoveTask = (id, status) =>
    attempt(async () => {
      await saveTask({ id, status });
      const nextTasks = tasks.map((t) => (t.id === id ? { ...t, status } : t));
      setTasks(nextTasks);
      syncProjects({ tasks: nextTasks });
    }, `Task moved to ${status}`);

  const handleDeleteTask = (id) => {
    const nextTasks = tasks.filter((t) => t.id !== id);
    setTasks(nextTasks);
    syncProjects({ tasks: nextTasks });
    setToast("Task deleted");
  };

  const handleUploadDoc = (doc) =>
    attempt(async () => {
      await uploadProjectDocument(doc);
      const nextDocs = [doc, ...docs];
      setDocs(nextDocs);
      syncProjects({ docs: nextDocs });
    }, "Document uploaded");

  const handleDeleteDoc = (id) => {
    const nextDocs = docs.filter((d) => d.id !== id);
    setDocs(nextDocs);
    syncProjects({ docs: nextDocs });
    setToast("Document deleted");
  };

  const handleSubmitProject = (id) =>
    attempt(async () => {
      const submittedOn = todayISO();
      const target = projects.find((p) => p.id === id);
      await updateProject(id, { submittedOn });
      const nextProjects = projects.map((p) =>
        p.id === id
          ? {
              ...p,
              submittedOn,
              review: {
                ...p.review,
                status: "Under Review",
                feedback: "",
                reviewedOn: null,
              },
            }
          : p,
      );
      setProjects(nextProjects);
      syncProjects({ projects: nextProjects });
      if (target) {
        submitSyncedProjectForReview({
          projectId: target.id,
          title: target.title,
          studentName: student?.fullName || "Rohan Deshmukh",
          batch: student?.batch || "Full Stack Batch FS-24",
          repoUrl: target.repoUrl || "",
        });
      }
    }, "Project submitted for trainer review");

  /* ---------- render ---------- */
  if (error)
    return (
      <div className="alert alert-danger">Could not load projects: {error}</div>
    );

  if (!loaded || !student) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const project = projects.find((p) => p.id === selectedId) || projects[0];

  let content;
  if (tab === "projects") {
    content = (
      <ProjectsTab
        projects={projects}
        tasks={tasks}
        selectedId={project ? project.id : ""}
        onOpen={(id) => {
          setSelectedId(id);
          setTab("tasks");
        }}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
      />
    );
  } else if (tab === "portfolio") {
    content = (
      <PortfolioTab
        me={me}
        student={student}
        projects={projects}
        members={members}
        tasks={tasks}
        commits={commits}
        pullRequests={pullRequests}
      />
    );
  } else if (!project) {
    content = (
      <div className="card">
        <EmptyState
          icon="bi-folder2"
          title="No project selected"
          text="Create a project in the Projects tab first."
        />
      </div>
    );
  } else {
    const pid = project.id;
    const team = teamOf(project, members);
    const pTasks = tasks.filter((t) => t.projectId === pid);
    const pCommits = commits.filter((c) => c.projectId === pid);
    const pPRs = pullRequests.filter((p) => p.projectId === pid);
    const pDocs = docs.filter((d) => d.projectId === pid);
    const locked = isSubmitted(project);

    if (tab === "team") {
      content = (
        <TeamTab
          project={project}
          members={members}
          tasks={tasks}
          setMembers={setMembers}
          setProjects={setProjects}
          onSyncTeam={(overrides) => syncProjects(overrides)}
          notify={setToast}
          locked={locked}
        />
      );
    } else if (tab === "tasks") {
      content = (
        <TasksTab
          project={project}
          team={team}
          tasks={pTasks}
          locked={locked}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          onMove={handleMoveTask}
        />
      );
    } else if (tab === "contributions") {
      content = (
        <ContributionsTab
          project={project}
          members={members}
          tasks={tasks}
          commits={commits}
          pullRequests={pullRequests}
        />
      );
    } else if (tab === "github") {
      content = (
        <GithubTab
          project={project}
          team={team}
          commits={pCommits}
          pullRequests={pPRs}
          locked={locked}
          onSaveRepo={(url) => handleSaveProject({ repoUrl: url }, pid)}
        />
      );
    } else if (tab === "submission") {
      content = (
        <SubmissionTab
          project={project}
          tasks={pTasks}
          docs={pDocs}
          uploaderName={student.fullName}
          onUpload={handleUploadDoc}
          onDeleteDoc={handleDeleteDoc}
          onSubmit={() => handleSubmitProject(pid)}
        />
      );
    } else if (tab === "review") {
      content = (
        <ReviewTab
          project={project}
          notes={notes.filter((n) => n.projectId === pid)}
          authorName={student.fullName}
          onAddNote={(n) => setNotes((prev) => [n, ...prev])}
        />
      );
    }
  }

  // Numbers for the stat cards (for the active project)
  let openTasks = 0;
  let totalCommits = 0;
  let totalPRs = 0;
  let myShare = 0;
  if (project) {
    const pTasks = tasks.filter((t) => t.projectId === project.id);
    openTasks = pTasks.filter((t) => t.status !== "Completed").length;
    totalCommits = commits.filter((c) => c.projectId === project.id).length;
    totalPRs = pullRequests.filter((p) => p.projectId === project.id).length;
    const mine = computeContributions({
      project,
      members,
      tasks,
      commits,
      pullRequests,
    }).find((r) => me && r.id === me.id);
    myShare = mine ? mine.share : 0;
  }

  const tabsWithCounts = TABS.map((t) =>
    t.id === "projects" ? { ...t, count: projects.length } : t,
  );

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-folder2"
            label="Projects"
            value={projects.length}
            sub={`${projects.filter((p) => p.verified).length} verified`}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-kanban"
            label="Open tasks"
            value={openTasks}
            sub="In the active project"
            color="warning"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-git"
            label="GitHub activity"
            value={totalCommits}
            sub={`${totalPRs} pull request${totalPRs === 1 ? "" : "s"}`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-bar-chart"
            label="My contribution"
            value={`${myShare}%`}
            sub="Share of team work"
            color="navy"
          />
        </div>
      </div>

      {project && tab !== "projects" && tab !== "portfolio" && (
        <div className="project-bar">
          <label htmlFor="activeProject">Active project:</label>
          <select
            id="activeProject"
            className="form-select"
            style={{ width: "auto", maxWidth: "100%" }}
            value={project.id}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {content}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
