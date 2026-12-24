import { getData, sendData } from "./api";
import {
  initialCompanyProfile,
  initialOpportunities,
  approvedCandidates,
  initialApplications,
  initialInterviews,
  initialOffers,
  initialPlacements,
} from "../../industry/data/industry.mock";
import { currentStudent } from "../data/student.mock";
import {
  loadSyncedIndustryWorkspace,
  pushErpNotification,
  saveSyncedIndustryWorkspace,
} from "../../../utils/erpSyncStore";

const STORAGE_PREFIX = "streamlinetech.student.industryPortal";

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function isOwnCandidateRecord(candidateId, student) {
  if (!candidateId || !student) return false;
  if (candidateId === student.id) return true;
  // Industry mock uses STU-2026-XXXX while Student module uses STL-2026-XXXX for the same demo student
  const studentSuffix = String(student.id || "").replace(/^(STL|STU)-/i, "");
  const candSuffix = String(candidateId).replace(/^(STL|STU)-/i, "");
  return Boolean(studentSuffix && candSuffix && studentSuffix === candSuffix);
}

function normalizeStageLabel(stage) {
  if (stage === "New Application") return "Applied";
  return stage;
}

export function getExistingStudentResume(student = currentStudent) {
  const match =
    approvedCandidates.find(
      (c) =>
        isOwnCandidateRecord(c.id, student) ||
        c.email.toLowerCase() === String(student.email || "").toLowerCase(),
    ) || approvedCandidates[0];
  return (
    match?.resumeFileName ||
    `${String(student.fullName || "Student").replace(/\s+/g, "_")}_Resume.pdf`
  );
}

export async function getStudentIndustryPortalData(student = currentStudent) {
  const studentId = student?.id || currentStudent.id;

  const synced = loadSyncedIndustryWorkspace();
  const [companyRaw, opportunitiesRaw, applicationsRaw, interviewsRaw, offersRaw] =
    await Promise.all([
      getData("/industry/company", synced?.profile || initialCompanyProfile),
      getData("/industry/opportunities", synced?.opportunities || initialOpportunities),
      getData(`/students/${studentId}/industry/applications`, synced?.applications || initialApplications),
      getData(`/students/${studentId}/industry/interviews`, synced?.interviews || initialInterviews),
      getData(`/students/${studentId}/industry/offers`, synced?.offers || initialOffers),
    ]);

  const company = synced?.profile || companyRaw;
  const opportunities = synced?.opportunities || opportunitiesRaw;
  const applications = synced?.applications || applicationsRaw;
  const interviews = synced?.interviews || interviewsRaw;
  const offers = synced?.offers || offersRaw;

  const savedApps = readStorage(`${STORAGE_PREFIX}.apps.${studentId}`, []);
  const savedOfferStatuses = readStorage(
    `${STORAGE_PREFIX}.offerStatus.${studentId}`,
    {},
  );
  const demoOfferEnabled = readStorage(
    `${STORAGE_PREFIX}.demoOffer.${studentId}`,
    false,
  );

  // Only authorized (Verified) companies and published (Active) openings are visible
  const isAuthorizedCompany = company?.verificationStatus === "Verified";
  const publishedOpenings = isAuthorizedCompany
    ? opportunities
        .filter((opp) => opp.status === "Active")
        .map((opp) => ({
          ...opp,
          companyName: company.name,
          companyWebsite: company.website,
          companyIndustry: company.industryType,
          skillsList: [
            ...(opp.technicalSkills || []),
            ...(opp.softSkills || []),
          ],
          skillsText: [
            ...(opp.technicalSkills || []),
            ...(opp.softSkills || []),
          ].join(", "),
        }))
    : [];

  // Scope strictly to the logged-in student's own applications
  const combinedMap = new Map();
  for (const app of [...applications, ...savedApps]) {
    if (isOwnCandidateRecord(app.candidateId, student)) {
      combinedMap.set(app.id, app);
    }
  }
  const combinedApps = Array.from(combinedMap.values());

  const ownInterviews = interviews.filter((i) =>
    isOwnCandidateRecord(i.candidateId, student),
  );

  const myApplications = combinedApps
    .map((app) => {
      const opp =
        opportunities.find((o) => o.id === app.opportunityId) || {};
      const interview = ownInterviews.find(
        (i) =>
          i.applicationId === app.id || i.opportunityId === app.opportunityId,
      );
      return {
        ...app,
        status: normalizeStageLabel(app.stage),
        roleTitle: opp.title || app.roleTitle || app.opportunityId,
        opportunityKind: opp.kind || app.opportunityKind || "Opening",
        location: opp.location || "",
        workMode: opp.workMode || "",
        companyName: company?.name || "Partner Company",
        resumeFileName:
          app.resumeFileName || getExistingStudentResume(student),
        interview: interview || null,
        history: (app.history || []).map((h) => ({
          ...h,
          stage: normalizeStageLabel(h.stage),
        })),
      };
    })
    .sort((a, b) => b.appliedOn.localeCompare(a.appliedOn));

  const ownOffersBase = offers.filter((o) =>
    isOwnCandidateRecord(o.candidateId, student),
  );

  const sampleDemoOffer =
    demoOfferEnabled && ownOffersBase.length === 0
      ? [
          {
            id: "OFR-DEMO-503",
            applicationId: myApplications[0]?.id || "APP-301",
            candidateId: studentId,
            opportunityId: "OPP-101",
            roleTitle: "Full Stack Engineering Intern",
            offerType: "Internship",
            compensation: "₹18,000 / month",
            joiningDate: "2027-01-05",
            location: "Pune Main (Hybrid)",
            releasedOn: "2026-12-17",
            status: "Released",
            notes:
              "Sample offer issued by TechNova Solutions Pvt. Ltd. for frontend demonstration.",
            isDemo: true,
          },
        ]
      : [];

  const myOffers = [...ownOffersBase, ...sampleDemoOffer].map((offer) => {
    const overrideStatus = savedOfferStatuses[offer.id];
    return {
      ...offer,
      status: overrideStatus || offer.status,
      companyName: company?.name || "Partner Company",
      contactPerson: company?.contactPerson || "HR Team",
    };
  });

  return {
    company,
    openings: publishedOpenings,
    applications: myApplications,
    interviews: ownInterviews,
    offers: myOffers,
    existingResume: getExistingStudentResume(student),
  };
}

export async function submitStudentApplication({
  student = currentStudent,
  opportunity,
  resumeFileName,
  coverNote = "",
  existingApplications = [],
}) {
  const duplicate = existingApplications.some(
    (a) => a.opportunityId === opportunity.id,
  );
  if (duplicate) {
    throw new Error("You have already applied for this opening.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const newApp = {
    id: `APP-${Date.now().toString().slice(-4)}`,
    candidateId: student.id,
    opportunityId: opportunity.id,
    roleTitle: opportunity.title,
    opportunityKind: opportunity.kind,
    appliedOn: today,
    stage: "New Application",
    resumeFileName,
    remarks: coverNote.trim() || "Submitted via Student Portal.",
    history: [
      {
        date: today,
        stage: "Applied",
        note: `Applied using ${resumeFileName}`,
        actor: student.fullName,
      },
    ],
  };

  await sendData(
    "post",
    `/students/${student.id}/industry/applications`,
    newApp,
  );

  const savedApps = readStorage(`${STORAGE_PREFIX}.apps.${student.id}`, []);
  writeStorage(`${STORAGE_PREFIX}.apps.${student.id}`, [newApp, ...savedApps]);

  const synced = loadSyncedIndustryWorkspace() || {
    profile: initialCompanyProfile,
    opportunities: initialOpportunities,
    applications: initialApplications,
    interviews: initialInterviews,
    offers: initialOffers,
    placements: initialPlacements,
  };
  saveSyncedIndustryWorkspace({
    ...synced,
    applications: [newApp, ...(synced.applications || [])],
  });
  pushErpNotification({
    roles: ["Industry / Company"],
    branch: opportunity.location || "Pune",
    type: "application",
    title: `New Application: ${opportunity.title}`,
    message: `${student.fullName} applied for ${opportunity.title}. Review in Applications.`,
  });
  return newApp;
}

export async function respondToOfferLetter({
  studentId = currentStudent.id,
  offerId,
  decision, // "Accepted" | "Declined"
}) {
  await sendData(
    "patch",
    `/students/${studentId}/industry/offers/${offerId}`,
    { status: decision },
  );

  const saved = readStorage(
    `${STORAGE_PREFIX}.offerStatus.${studentId}`,
    {},
  );
  saved[offerId] = decision;
  writeStorage(`${STORAGE_PREFIX}.offerStatus.${studentId}`, saved);

  const synced = loadSyncedIndustryWorkspace();
  if (synced) {
    const nextOffers = (synced.offers || []).map((o) =>
      o.id === offerId ? { ...o, status: decision } : o,
    );
    const targetOffer = (synced.offers || []).find((o) => o.id === offerId);
    const nextStage = decision === "Accepted" ? "Joined" : "Rejected";
    const nextApps = targetOffer
      ? (synced.applications || []).map((a) =>
          a.id === targetOffer.applicationId ||
          (a.candidateId === targetOffer.candidateId &&
            a.opportunityId === targetOffer.opportunityId)
            ? { ...a, stage: nextStage }
            : a,
        )
      : synced.applications;
    saveSyncedIndustryWorkspace({
      ...synced,
      offers: nextOffers,
      applications: nextApps,
    });
    pushErpNotification({
      roles: ["Industry / Company", "Super Admin", "Branch Owner"],
      branch: "Pune",
      type: "offer",
      title: `Offer ${decision}: ${targetOffer?.roleTitle || offerId}`,
      message: `Candidate ${decision.toLowerCase()} offer ${offerId}.`,
    });
  }
  return decision;
}

export function setDemoOfferPreview(studentId = currentStudent.id, enabled) {
  writeStorage(`${STORAGE_PREFIX}.demoOffer.${studentId}`, Boolean(enabled));
  if (!enabled) {
    writeStorage(`${STORAGE_PREFIX}.offerStatus.${studentId}`, null);
  }
}
