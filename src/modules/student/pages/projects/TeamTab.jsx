import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import EmptyState from "../../components/common/EmptyState";

import { validate, required } from "../../utils/validators";
import { initialsOf } from "../../utils/formatters";
import { roleOf, teamOf } from "../../utils/projectHelpers";

const ROLES = [
  "Team Lead",
  "Backend Developer",
  "Frontend Developer",
  "Full Stack Developer",
  "Data Analyst",
  "UI Designer",
  "QA and Documentation",
];
const EMPTY = { name: "", studentId: "", role: "" };

export default function TeamTab({
  project,
  members,
  tasks,
  setMembers,
  setProjects,
  onSyncTeam,
  notify,
  locked,
}) {
  const [modal, setModal] = useState({ show: false, member: null }); // member set when changing a role
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [toRemove, setToRemove] = useState(null);

  const team = teamOf(project, members);
  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const close = () => setModal({ show: false, member: null });

  const openAdd = () => {
    setForm(EMPTY);
    setErrors({});
    setModal({ show: true, member: null });
  };

  const openRole = (m) => {
    setForm({ name: m.name, studentId: m.studentId, role: roleOf(project, m) });
    setErrors({});
    setModal({ show: true, member: m });
  };

  const setRole = (memberId, role) => {
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === project.id
          ? { ...p, roles: { ...p.roles, [memberId]: role } }
          : p,
      );
      if (onSyncTeam) onSyncTeam({ projects: next });
      return next;
    });
  };

  const submit = () => {
    const editing = modal.member;
    const rules = {
      role: [
        required("Role"),
        (v) => {
          const lead = team.find((m) => roleOf(project, m) === "Team Lead");
          return v === "Team Lead" &&
            lead &&
            (!editing || lead.id !== editing.id)
            ? "This project already has a Team Lead"
            : "";
        },
      ],
    };

    if (!editing) {
      rules.name = [required("Name")];
      rules.studentId = [
        required("Student ID"),
        (v) =>
          /^STL-\d{4}-\d{4}$/.test(v.trim())
            ? ""
            : "Use the format STL-2026-0142",
        (v) =>
          team.some((m) => m.studentId === v.trim())
            ? "This student is already in the team"
            : "",
      ];
    }

    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    if (editing) {
      setRole(editing.id, form.role);
      notify("Role updated");
    } else {
      const sid = form.studentId.trim();
      let member = members.find((m) => m.studentId === sid);
      let nextMembers = members;
      if (!member) {
        member = {
          id: `m${Date.now()}`,
          name: form.name.trim(),
          studentId: sid,
          role: form.role,
        };
        nextMembers = [...members, member];
        setMembers(nextMembers);
      }
      setProjects((prev) => {
        const next = prev.map((p) =>
          p.id === project.id
            ? {
                ...p,
                teamIds: [...p.teamIds, member.id],
                roles: { ...p.roles, [member.id]: form.role },
              }
            : p,
        );
        if (onSyncTeam) onSyncTeam({ members: nextMembers, projects: next });
        return next;
      });
      notify(`${member.name} added to the team`);
    }
    close();
  };

  const askRemove = (m) => {
    if (roleOf(project, m) === "Team Lead") {
      notify("The Team Lead cannot be removed. Change the role first.");
      return;
    }
    if (projectTasks.some((t) => t.assigneeId === m.id)) {
      notify(`${m.name} still has tasks. Reassign them before removing.`);
      return;
    }
    setToRemove(m);
  };

  const confirmRemove = () => {
    setProjects((prev) => {
      const next = prev.map((p) => {
        if (p.id !== project.id) return p;
        const roles = { ...p.roles };
        delete roles[toRemove.id];
        return {
          ...p,
          teamIds: p.teamIds.filter((id) => id !== toRemove.id),
          roles,
        };
      });
      if (onSyncTeam) onSyncTeam({ projects: next });
      return next;
    });
    notify(`${toRemove.name} removed from the team`);
    setToRemove(null);
  };

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Project team · {team.length} members</span>
        {!locked && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openAdd}
          >
            <i className="bi bi-person-plus me-1" /> Add member
          </button>
        )}
      </div>
      <div className="card-body">
        {team.length === 0 ? (
          <EmptyState
            icon="bi-people"
            title="No team members"
            text="Add members to form the team."
          />
        ) : (
          <div className="row g-3">
            {team.map((m) => {
              const mine = projectTasks.filter((t) => t.assigneeId === m.id);
              const done = mine.filter((t) => t.status === "Completed").length;
              return (
                <div className="col-md-6 col-xl-3" key={m.id}>
                  <div className="card member-card h-100">
                    <div className="card-body">
                      <div className="d-flex gap-3 align-items-center">
                        <div className="trainer-avatar">
                          {initialsOf(m.name)}
                        </div>
                        <div>
                          <div
                            className="fw-semibold"
                            style={{ color: "var(--navy)" }}
                          >
                            {m.name}
                          </div>
                          <div className="small text-muted">{m.studentId}</div>
                        </div>
                      </div>
                      <span className="status-badge primary align-self-start">
                        {roleOf(project, m)}
                      </span>
                      <div className="mini-stats">
                        <div>
                          <div className="num">{mine.length}</div>
                          <div className="lbl">Tasks</div>
                        </div>
                        <div>
                          <div className="num">{done}</div>
                          <div className="lbl">Done</div>
                        </div>
                        <div>
                          <div className="num">{mine.length - done}</div>
                          <div className="lbl">Open</div>
                        </div>
                      </div>
                      {!locked && (
                        <div className="d-flex gap-2 mt-auto">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm flex-grow-1"
                            onClick={() => openRole(m)}
                          >
                            Change role
                          </button>
                          <button
                            type="button"
                            className="action-btn danger"
                            onClick={() => askRemove(m)}
                            aria-label="Remove"
                          >
                            <i className="bi bi-person-dash" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {locked && (
          <div className="small text-muted mt-3">
            The project is submitted, so the team is locked.
          </div>
        )}
      </div>

      <FormModal
        show={modal.show}
        title={
          modal.member ? `Change role: ${modal.member.name}` : "Add team member"
        }
        onClose={close}
        onSubmit={submit}
        submitLabel={modal.member ? "Save role" : "Add member"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Name"
            name="name"
            required
            disabled={!!modal.member}
            value={form.name}
            onChange={onChange}
            error={errors.name}
          />
          <FormField
            className="col-12"
            label="Student ID"
            name="studentId"
            required
            disabled={!!modal.member}
            placeholder="STL-2026-0170"
            value={form.studentId}
            onChange={onChange}
            error={errors.studentId}
          />
          <FormField
            className="col-12"
            label="Role in this project"
            name="role"
            type="select"
            required
            options={ROLES}
            value={form.role}
            onChange={onChange}
            error={errors.role}
          />
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toRemove}
        title="Remove from team?"
        message={
          toRemove
            ? `${toRemove.name} will no longer be part of this project.`
            : ""
        }
        confirmLabel="Remove"
        onConfirm={confirmRemove}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
