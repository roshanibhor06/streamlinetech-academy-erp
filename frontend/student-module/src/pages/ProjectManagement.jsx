import { useEffect, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import EmptyState from "../components/common/EmptyState";
import Toast from "../components/common/Toast";

import ProjectsTab from "./projects/ProjectsTab";
import TeamTab from "./projects/TeamTab";
import TasksTab from "./projects/TasksTab";
import MilestonesTab from "./projects/MilestonesTab";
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
  getMilestones,
  saveMilestone,
  getCommits,
  getPullRequests,
  getProjectDocuments,
  uploadProjectDocument,
} from "../services/projectService";
import { useStudent } from "../context/StudentContext";
import {
  computeContributions,
  isSubmitted,
  teamOf,
  todayISO,
} from "../utils/projectHelpers";

const TABS = [
  { id: "projects", label: "Projects", icon: "bi-folder2" },
  { id: "team", label: "Team", icon: "bi-people" },
  { id: "tasks", label: "Tasks", icon: "bi-kanban" },
  { id: "milestones", label: "Milestones", icon: "bi-flag" },
  { id: "contributions", label: "Contributions", icon: "bi-bar-chart" },
  { id: "github", label: "GitHub", icon: "bi-github" },
  { id: "submission", label: "Submission", icon: "bi-cloud-upload" },
  { id: "review", label: "Review", icon: "bi-chat-square-text" },
  { id: "portfolio", label: "Portfolio", icon: "bi-award" },
];

export default function ProjectManagement() {
  const { student } = useStudent();

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [commits, setCommits] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [docs, setDocs] = useState([]);
  const [notes, setNotes] = useState([]);
  const [tab, setTab] = useState("projects");
  const [selectedId, setSelectedId] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getProjects(),
      getTeamMembers(),
      getTasks(),
      getMilestones(),
      getCommits(),
      getPullRequests(),
      getProjectDocuments(),
    ])
      .then(([p, m, t, ms, c, pr, d]) => {
        if (!active) return;
        setProjects(p);
        setMembers(m);
        setTasks(t);
        setMilestones(ms);
        setCommits(c);
        setPullRequests(pr);
        setDocs(d);
        setSelectedId(p[0] ? p[0].id : "");
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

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
          setProjects((prev) =>
            prev.map((p) => (p.id === id ? { ...p, ...data } : p)),
          );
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
          setProjects((prev) => [created, ...prev]);
          setSelectedId(created.id);
        }, "Project created");

  const handleDeleteProject = (id) =>
    attempt(async () => {
      await deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setTasks((prev) => prev.filter((t) => t.projectId !== id));
      setMilestones((prev) => prev.filter((m) => m.projectId !== id));
      setCommits((prev) => prev.filter((c) => c.projectId !== id));
      setPullRequests((prev) => prev.filter((p) => p.projectId !== id));
      setDocs((prev) => prev.filter((d) => d.projectId !== id));
    }, "Project deleted");

  const handleSaveTask = (task, isNew) =>
    attempt(
      async () => {
        await saveTask(task);
        setTasks((prev) =>
          isNew
            ? [task, ...prev]
            : prev.map((t) => (t.id === task.id ? task : t)),
        );
      },
      isNew ? "Task added" : "Task updated",
    );

  const handleMoveTask = (id, status) =>
    attempt(async () => {
      await saveTask({ id, status });
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    }, `Task moved to ${status}`);

  const handleDeleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setToast("Task deleted");
  };

  const handleSaveMilestone = (ms, isNew) =>
    attempt(
      async () => {
        await saveMilestone(ms);
        setMilestones((prev) =>
          isNew ? [ms, ...prev] : prev.map((m) => (m.id === ms.id ? ms : m)),
        );
      },
      isNew ? "Milestone added" : "Milestone updated",
    );

  const handleDeleteMilestone = (id) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    setToast("Milestone deleted");
  };

  const handleUploadDoc = (doc) =>
    attempt(async () => {
      await uploadProjectDocument(doc);
      setDocs((prev) => [doc, ...prev]);
    }, "Document uploaded");

  const handleDeleteDoc = (id) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
    setToast("Document deleted");
  };

  const handleSubmitProject = (id) =>
    attempt(async () => {
      const submittedOn = todayISO();
      await updateProject(id, { submittedOn });
      setProjects((prev) =>
        prev.map((p) =>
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
        ),
      );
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
    const pMilestones = milestones.filter((m) => m.projectId === pid);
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
    } else if (tab === "milestones") {
      content = (
        <MilestonesTab
          project={project}
          milestones={pMilestones}
          locked={locked}
          onSave={handleSaveMilestone}
          onDelete={handleDeleteMilestone}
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
          milestones={pMilestones}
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
  let milestonesDone = 0;
  let milestonesTotal = 0;
  let myShare = 0;
  if (project) {
    const pTasks = tasks.filter((t) => t.projectId === project.id);
    openTasks = pTasks.filter((t) => t.status !== "Completed").length;
    const pm = milestones.filter((m) => m.projectId === project.id);
    milestonesTotal = pm.length;
    milestonesDone = pm.filter((m) => m.status === "Completed").length;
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
      <PageHeader
        title="My Projects"
        subtitle="Plan projects, track team contributions, link GitHub, submit and get trainer verification."
      />

      <MockDataBanner />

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
            icon="bi-flag"
            label="Milestones"
            value={`${milestonesDone}/${milestonesTotal}`}
            sub="Completed"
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
