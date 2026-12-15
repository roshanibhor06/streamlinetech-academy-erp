import { getIndustryData, sendIndustryData } from "./api";
import {
  initialCompanyProfile,
  initialOpportunities,
  approvedCandidates,
  initialApplications,
  initialInterviews,
  initialOffers,
  initialPlacements,
  initialSkillRequirements,
  initialNotifications,
  initialMessages,
} from "../data/industry.mock";

// API-ready service methods for Spring Boot + SQL Server integration.
export const fetchIndustryBundle = () =>
  getIndustryData("/workspace", {
    profile: initialCompanyProfile,
    opportunities: initialOpportunities,
    candidates: approvedCandidates,
    applications: initialApplications,
    interviews: initialInterviews,
    offers: initialOffers,
    placements: initialPlacements,
    skillRequirements: initialSkillRequirements,
    notifications: initialNotifications,
    messages: initialMessages,
  });

export const updateCompanyProfileApi = (profile) =>
  sendIndustryData("put", "/profile", profile, profile);

export const saveOpportunityApi = (opp, isNew) =>
  sendIndustryData(
    isNew ? "post" : "put",
    isNew ? "/opportunities" : `/opportunities/${opp.id}`,
    opp,
    opp,
  );

export const updateApplicationStageApi = (appId, payload) =>
  sendIndustryData("patch", `/applications/${appId}/stage`, payload, payload);

export const saveInterviewApi = (interview, isNew) =>
  sendIndustryData(
    isNew ? "post" : "put",
    isNew ? "/interviews" : `/interviews/${interview.id}`,
    interview,
    interview,
  );

export const saveOfferApi = (offer, isNew) =>
  sendIndustryData(
    isNew ? "post" : "put",
    isNew ? "/offers" : `/offers/${offer.id}`,
    offer,
    offer,
  );

export const saveSkillRequirementApi = (req, isNew) =>
  sendIndustryData(
    isNew ? "post" : "put",
    isNew ? "/skill-requirements" : `/skill-requirements/${req.id}`,
    req,
    req,
  );

export const sendAcademyMessageApi = (msg) =>
  sendIndustryData("post", "/communications", msg, msg);
