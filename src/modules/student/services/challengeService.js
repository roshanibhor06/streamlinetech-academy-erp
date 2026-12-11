import { getData, sendData } from "./api";
import {
  challenges,
  competitions,
  leaderboard,
  achievements,
} from "../data/mockData";

export const getChallenges = () => getData("/challenges", challenges);
export const startChallenge = (id) =>
  sendData("post", `/challenges/${id}/start`, null, { id });

export const getCompetitions = () => getData("/competitions", competitions);
export const registerForCompetition = (id) =>
  sendData("post", `/competitions/${id}/register`, null, { id });

export const getLeaderboard = () => getData("/leaderboard", leaderboard);
export const getAchievements = () => getData("/achievements", achievements);

export const submitChallenge = (id, payload) =>
  sendData("post", `/challenges/${id}/submission`, payload, { id });
