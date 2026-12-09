import { getData, sendData } from "./api";
import {
  projects,
  teamMembers,
  projectTasks,
  milestones,
  commits,
  pullRequests,
  projectDocuments,
} from "../data/mockData";

export const getProjects = () => getData("/projects", projects);
export const createProject = (payload) =>
  sendData("post", "/projects", payload);
export const updateProject = (id, payload) =>
  sendData("put", `/projects/${id}`, payload);
export const deleteProject = (id) =>
  sendData("delete", `/projects/${id}`, null, { id });

export const getTeamMembers = () => getData("/projects/team", teamMembers);
export const getTasks = () => getData("/projects/tasks", projectTasks);
export const saveTask = (payload) =>
  sendData("post", "/projects/tasks", payload);
export const getMilestones = () => getData("/projects/milestones", milestones);
export const saveMilestone = (payload) =>
  sendData("post", "/projects/milestones", payload);

// GitHub data: today this is sample data. Later the backend can sync it from GitHub.
export const getCommits = () => getData("/projects/commits", commits);
export const getPullRequests = () =>
  getData("/projects/pull-requests", pullRequests);

export const getProjectDocuments = () =>
  getData("/projects/documents", projectDocuments);
export const uploadProjectDocument = (formData) =>
  sendData("post", "/projects/documents", formData);
