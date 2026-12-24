import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  fetchIndustryBundle,
  saveInterviewApi,
  saveOfferApi,
  saveOpportunityApi,
  saveSkillRequirementApi,
  sendAcademyMessageApi,
  updateApplicationStageApi,
  updateCompanyProfileApi,
} from "../services/industryService";
import {
  ERP_SYNC_EVENT,
  loadSyncedIndustryWorkspace,
  pushErpNotification,
  saveSyncedIndustryWorkspace,
} from "../../../utils/erpSyncStore";

const IndustryContext = createContext(null);

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function nowLabel() {
  return new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function IndustryProvider({
  children,
  loggedInUser,
  onNavigate,
  onNotify,
}) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [offers, setOffers] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [skillRequirements, setSkillRequirements] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [messages, setMessages] = useState([]);

  const [compareIds, setCompareIds] = useState(["STU-2026-0142", "STU-2026-0134"]);
  const [viewingCandidateId, setViewingCandidateId] = useState(null);
  const isLocalWriteRef = useRef(false);

  const persistWorkspace = (patch) => {
    isLocalWriteRef.current = true;
    saveSyncedIndustryWorkspace(patch);
    setTimeout(() => {
      isLocalWriteRef.current = false;
    }, 0);
  };

  useEffect(() => {
    let active = true;
    fetchIndustryBundle().then((bundle) => {
      if (!active) return;
      const synced = loadSyncedIndustryWorkspace();
      const mergedProfile = {
        ...(synced?.profile || bundle.profile),
        name: loggedInUser?.name || synced?.profile?.name || bundle.profile.name,
        contactEmail:
          loggedInUser?.email ||
          synced?.profile?.contactEmail ||
          bundle.profile.contactEmail,
      };
      const initOpps = synced?.opportunities || bundle.opportunities;
      const initApps = synced?.applications || bundle.applications;
      const initInts = synced?.interviews || bundle.interviews;
      const initOffers = synced?.offers || bundle.offers;
      const initPlacements = synced?.placements || bundle.placements;
      const initSkills = synced?.skillRequirements || bundle.skillRequirements;
      const initMessages = synced?.messages || bundle.messages;

      setProfile(mergedProfile);
      setOpportunities(initOpps);
      setCandidates(bundle.candidates);
      setApplications(initApps);
      setInterviews(initInts);
      setOffers(initOffers);
      setPlacements(initPlacements);
      setSkillRequirements(initSkills);
      setNotifications(bundle.notifications);
      setMessages(initMessages);
      if (!synced) {
        persistWorkspace({
          profile: mergedProfile,
          opportunities: initOpps,
          applications: initApps,
          interviews: initInts,
          offers: initOffers,
          placements: initPlacements,
          skillRequirements: initSkills,
          messages: initMessages,
        });
      }
      setLoading(false);
    });

    const onSync = () => {
      if (isLocalWriteRef.current) return;
      const synced = loadSyncedIndustryWorkspace();
      if (!synced) return;
      if (synced.profile) setProfile(synced.profile);
      if (Array.isArray(synced.opportunities)) setOpportunities(synced.opportunities);
      if (Array.isArray(synced.applications)) setApplications(synced.applications);
      if (Array.isArray(synced.interviews)) setInterviews(synced.interviews);
      if (Array.isArray(synced.offers)) setOffers(synced.offers);
      if (Array.isArray(synced.placements)) setPlacements(synced.placements);
      if (Array.isArray(synced.skillRequirements)) setSkillRequirements(synced.skillRequirements);
      if (Array.isArray(synced.messages)) setMessages(synced.messages);
    };
    window.addEventListener(ERP_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [loggedInUser?.name, loggedInUser?.email]);

  const notify = (msg, type = "success") => {
    if (onNotify) onNotify(msg, type);
  };

  const pushNotification = (type, title, detail, targetPage) => {
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        type,
        title,
        detail,
        timestamp: nowLabel(),
        read: false,
        targetPage,
      },
      ...prev,
    ]);
  };

  const updateProfile = async (nextProfile) => {
    await updateCompanyProfileApi(nextProfile);
    setProfile(nextProfile);
    persistWorkspace({ profile: nextProfile });
    notify("Company profile updated.");
  };

  const saveOpportunity = async (payload) => {
    const isNew = !payload.id;
    const record = isNew
      ? {
          ...payload,
          id: `OPP-${101 + opportunities.length}`,
          applicantsCount: 0,
          postedOn: todayIso(),
        }
      : payload;

    await saveOpportunityApi(record, isNew);
    const nextOpps = isNew
      ? [record, ...opportunities]
      : opportunities.map((o) => (o.id === record.id ? record : o));
    setOpportunities(nextOpps);
    persistWorkspace({ opportunities: nextOpps });
    if (record.status === "Active") {
      pushErpNotification({
        roles: ["Student"],
        branch: record.location || "Pune",
        type: "industry",
        title: isNew ? `New Opening: ${record.title}` : `Opening Updated: ${record.title}`,
        message: `${profile?.name || "Partner Company"} posted ${record.kind}: ${record.title}. Apply from Jobs & Internships.`,
      });
    }
    notify(
      isNew
        ? `Opportunity "${record.title}" created (${record.status}).`
        : `Opportunity "${record.title}" updated.`,
    );
  };

  const changeOpportunityStatus = async (id, status) => {
    const existing = opportunities.find((o) => o.id === id);
    if (!existing) return;
    const updated = { ...existing, status };
    await saveOpportunityApi(updated, false);
    const nextOpps = opportunities.map((o) => (o.id === id ? updated : o));
    setOpportunities(nextOpps);
    persistWorkspace({ opportunities: nextOpps });
    notify(`"${existing.title}" marked as ${status}.`);
  };

  const deleteOpportunity = (id) => {
    const nextOpps = opportunities.filter((o) => o.id !== id);
    setOpportunities(nextOpps);
    persistWorkspace({ opportunities: nextOpps });
    notify("Opportunity removed.");
  };

  const updateApplicationStage = async (appId, nextStage, remark) => {
    const actor = profile?.contactPerson || loggedInUser?.name || "Industry HR";
    const entry = {
      date: todayIso(),
      stage: nextStage,
      note: remark?.trim() || `Moved to ${nextStage}`,
      actor,
    };

    await updateApplicationStageApi(appId, { stage: nextStage, remark: entry.note });

    const targetApp = applications.find((a) => a.id === appId);
    const linkedCandidateId = targetApp?.candidateId || null;
    const linkedOppId = targetApp?.opportunityId || null;

    const nextApps = applications.map((app) =>
      app.id !== appId
        ? app
        : {
            ...app,
            stage: nextStage,
            remarks: remark?.trim() || app.remarks,
            history: [...app.history, entry],
          },
    );
    setApplications(nextApps);

    let nextPlacements = placements;
    if (linkedCandidateId) {
      if (nextStage === "Joined") {
        setCandidates((prev) =>
          prev.map((c) =>
            c.id === linkedCandidateId ? { ...c, placementStatus: "Placed" } : c,
          ),
        );
      } else if (nextStage === "Shortlisted" || nextStage === "Interview Scheduled" || nextStage === "Selected") {
        setCandidates((prev) =>
          prev.map((c) =>
            c.id === linkedCandidateId && c.placementStatus === "Available"
              ? { ...c, placementStatus: "In Pipeline" }
              : c,
          ),
        );
      }

      if (nextStage === "Joined") {
        const cand = candidates.find((c) => c.id === linkedCandidateId);
        const opp = opportunities.find((o) => o.id === linkedOppId);
        const exists = placements.some((p) => p.candidateId === linkedCandidateId);
        nextPlacements = exists
          ? placements.map((p) =>
              p.candidateId === linkedCandidateId
                ? { ...p, joiningStatus: "Joined", lastCheckIn: todayIso() }
                : p,
            )
          : [
              {
                id: `PLC-${601 + placements.length}`,
                candidateId: linkedCandidateId,
                roleTitle: opp?.title || "Trainee Role",
                company: profile?.name || "TechNova Solutions Pvt. Ltd.",
                branch: cand?.branch || "Pune Main",
                workLocation: `${opp?.location || "Pune Main"} (${opp?.workMode || "Hybrid"})`,
                packageLabel: opp?.compensation || "TBD",
                joiningDate: todayIso(),
                joiningStatus: "Joined",
                internshipProgress: 10,
                mentorName: profile?.contactPerson || "Assigned Mentor",
                lastCheckIn: todayIso(),
                remarks: "Joined via Streamline Tech Industry Portal.",
              },
              ...placements,
            ];
        setPlacements(nextPlacements);
      }

      const cand = candidates.find((c) => c.id === linkedCandidateId);
      const opp = opportunities.find((o) => o.id === linkedOppId);
      pushErpNotification({
        roles: ["Student"],
        branch: cand?.branch || "Pune",
        type: "industry",
        title: `Application Update: ${nextStage}`,
        message: `${profile?.name || "Company"} updated your application for ${opp?.title || "Open Role"} to ${nextStage}.`,
        recipientCodes: [linkedCandidateId, linkedCandidateId.replace(/^STU-/i, "STL-")],
        recipientNames: cand?.name ? [cand.name] : [],
      });
    }

    persistWorkspace({ applications: nextApps, placements: nextPlacements });
    notify(`Application ${appId} updated to ${nextStage}.`);
  };

  const shortlistCandidate = async (candidateId, opportunityId, remark) => {
    const existing = applications.find(
      (a) => a.candidateId === candidateId && (!opportunityId || a.opportunityId === opportunityId),
    );
    if (existing) {
      await updateApplicationStage(
        existing.id,
        "Shortlisted",
        remark || "Shortlisted from Candidate Database",
      );
      return;
    }

    const opp =
      opportunities.find((o) => o.id === opportunityId) ||
      opportunities.find((o) => o.status === "Active") ||
      opportunities[0];
    const cand = candidates.find((c) => c.id === candidateId);
    const actor = profile?.contactPerson || loggedInUser?.name || "Industry HR";

    const newApp = {
      id: `APP-${301 + applications.length}`,
      candidateId,
      opportunityId: opp?.id || "OPP-101",
      appliedOn: todayIso(),
      stage: "Shortlisted",
      matchScore: cand?.academicScore || 85,
      remarks: remark?.trim() || "Shortlisted directly by Industry Partner.",
      history: [
        {
          date: todayIso(),
          stage: "Shortlisted",
          note: remark?.trim() || "Shortlisted from talent pool",
          actor,
        },
      ],
    };

    const nextApps = [newApp, ...applications];
    setApplications(nextApps);
    persistWorkspace({ applications: nextApps });
    setCandidates((prev) =>
      prev.map((c) =>
        c.id === candidateId && c.placementStatus === "Available"
          ? { ...c, placementStatus: "In Pipeline" }
          : c,
      ),
    );
    pushErpNotification({
      roles: ["Student"],
      branch: cand?.branch || "Pune",
      type: "industry",
      title: `Shortlisted for ${opp?.title || "Open Role"}`,
      message: `${profile?.name || "Partner Company"} shortlisted your profile.`,
      recipientCodes: [candidateId, candidateId.replace(/^STU-/i, "STL-")],
      recipientNames: cand?.name ? [cand.name] : [],
    });
    pushNotification(
      "Candidate",
      `Shortlisted ${cand?.name || candidateId}`,
      `Added to Shortlisted stage for ${opp?.title || "Open Role"}.`,
      "industry-shortlist",
    );
    notify(`${cand?.name || "Candidate"} shortlisted.`);
  };

  const setCandidateDirectStage = async (
    candidateId,
    opportunityId,
    nextStage,
    remark,
  ) => {
    const existing = applications.find(
      (a) =>
        a.candidateId === candidateId &&
        (!opportunityId || a.opportunityId === opportunityId),
    );
    if (existing) {
      await updateApplicationStage(existing.id, nextStage, remark);
      return;
    }

    const opp =
      opportunities.find((o) => o.id === opportunityId) ||
      opportunities.find((o) => o.status === "Active") ||
      opportunities[0];
    const cand = candidates.find((c) => c.id === candidateId);
    const actor = profile?.contactPerson || loggedInUser?.name || "Industry HR";

    const newApp = {
      id: `APP-${301 + applications.length}`,
      candidateId,
      opportunityId: opp?.id || "OPP-101",
      appliedOn: todayIso(),
      stage: nextStage,
      matchScore: cand?.academicScore || 85,
      remarks: remark?.trim() || `Marked ${nextStage}`,
      history: [
        {
          date: todayIso(),
          stage: nextStage,
          note: remark?.trim() || `Updated to ${nextStage}`,
          actor,
        },
      ],
    };

    const nextApps = [newApp, ...applications];
    setApplications(nextApps);
    persistWorkspace({ applications: nextApps });
    if (nextStage === "Selected" || nextStage === "Shortlisted") {
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId && c.placementStatus === "Available"
            ? { ...c, placementStatus: "In Pipeline" }
            : c,
        ),
      );
    }
    pushErpNotification({
      roles: ["Student"],
      branch: cand?.branch || "Pune",
      type: "industry",
      title: `Application Status: ${nextStage}`,
      message: `${profile?.name || "Partner Company"} marked your profile as ${nextStage} for ${opp?.title || "Open Role"}.`,
      recipientCodes: [candidateId, candidateId.replace(/^STU-/i, "STL-")],
      recipientNames: cand?.name ? [cand.name] : [],
    });
    notify(`${cand?.name || "Candidate"} marked as ${nextStage}.`);
  };

  const scheduleInterview = async (payload) => {
    const newInt = {
      ...payload,
      id: `INT-${401 + interviews.length}`,
      status: "Scheduled",
      rating: null,
      feedback: "",
    };
    await saveInterviewApi(newInt, true);
    const nextInts = [newInt, ...interviews];
    setInterviews(nextInts);

    const linkedApp = applications.find(
      (a) =>
        a.id === payload.applicationId ||
        (a.candidateId === payload.candidateId && a.opportunityId === payload.opportunityId),
    );
    if (linkedApp) {
      persistWorkspace({ interviews: nextInts });
      await updateApplicationStage(
        linkedApp.id,
        "Interview Scheduled",
        `Scheduled ${payload.round || "Technical"} on ${payload.date} at ${payload.time}`,
      );
    } else {
      const normCid = (val = "") =>
      String(val || "").trim().toUpperCase().replace(/^(STL|STU)-/, "");
    const cand = candidates.find(
      (c) => c.id === payload.candidateId || normCid(c.id) === normCid(payload.candidateId),
    );
      const actor = profile?.contactPerson || "Industry HR";
      const nextApps = [
        {
          id: `APP-${301 + applications.length}`,
          candidateId: payload.candidateId,
          opportunityId: payload.opportunityId,
          appliedOn: todayIso(),
          stage: "Interview Scheduled",
          matchScore: cand?.academicScore || 85,
          remarks: `${payload.round || "Interview"} scheduled`,
          history: [
            {
              date: todayIso(),
              stage: "Interview Scheduled",
              note: `${payload.round || "Interview"} scheduled on ${payload.date} at ${payload.time}`,
              actor,
            },
          ],
        },
        ...applications,
      ];
      setApplications(nextApps);
      persistWorkspace({ interviews: nextInts, applications: nextApps });
    }

    const normCid = (val = "") =>
      String(val || "").trim().toUpperCase().replace(/^(STL|STU)-/, "");
    const cand = candidates.find(
      (c) => c.id === payload.candidateId || normCid(c.id) === normCid(payload.candidateId),
    );
    pushErpNotification({
      roles: ["Student"],
      branch: cand?.branch || "Pune",
      type: "industry",
      title: `Interview Scheduled: ${payload.date} at ${payload.time}`,
      message: `${profile?.name || "Partner Company"} scheduled an interview (${payload.mode}). Check Jobs & Internships.`,
      recipientCodes: [payload.candidateId, String(payload.candidateId).replace(/^STU-/i, "STL-")],
      recipientNames: cand?.name ? [cand.name] : [],
    });
    pushNotification(
      "Interview",
      `Interview scheduled with ${cand?.name || payload.candidateId}`,
      `${payload.round || "Interview"} on ${payload.date} at ${payload.time} (${payload.mode}).`,
      "industry-interviews",
    );
    notify("Interview scheduled successfully.");
  };

  const updateInterview = async (id, updates, outcomeStage) => {
    const existing = interviews.find((i) => i.id === id);
    if (!existing) return;
    const next = { ...existing, ...updates };
    await saveInterviewApi(next, false);
    const nextInts = interviews.map((i) => (i.id === id ? next : i));
    setInterviews(nextInts);
    persistWorkspace({ interviews: nextInts });

    if (outcomeStage && existing.applicationId) {
      await updateApplicationStage(
        existing.applicationId,
        outcomeStage,
        updates.feedback || `Interview marked ${outcomeStage}`,
      );
    } else {
      notify("Interview record updated.");
    }
  };

  const releaseOffer = async (payload) => {
    const newOffer = {
      ...payload,
      id: `OFR-${501 + offers.length}`,
      releasedOn: todayIso(),
      status: "Released",
    };
    await saveOfferApi(newOffer, true);
    const nextOffers = [newOffer, ...offers];
    setOffers(nextOffers);

    if (payload.applicationId) {
      await updateApplicationStage(
        payload.applicationId,
        "Offer Released",
        `Offer released (${payload.compensation}) · Joining ${payload.joiningDate}`,
      );
    }

    const normCid = (val = "") =>
      String(val || "").trim().toUpperCase().replace(/^(STL|STU)-/, "");
    const cand = candidates.find(
      (c) => c.id === payload.candidateId || normCid(c.id) === normCid(payload.candidateId),
    );
    const nextPlacements = placements.some((p) => p.candidateId === payload.candidateId)
      ? placements
      : [
          {
            id: `PLC-${601 + placements.length}`,
            candidateId: payload.candidateId,
            roleTitle: payload.roleTitle,
            company: profile?.name || "TechNova Solutions Pvt. Ltd.",
            branch: cand?.branch || "Pune Main",
            workLocation: payload.location,
            packageLabel: payload.compensation,
            joiningDate: payload.joiningDate,
            joiningStatus: "Pending Joining",
            internshipProgress: 0,
            mentorName: profile?.contactPerson || "Assigned Mentor",
            lastCheckIn: todayIso(),
            remarks: "Offer released; awaiting joining confirmation.",
          },
          ...placements,
        ];
    setPlacements(nextPlacements);
    persistWorkspace({ offers: nextOffers, placements: nextPlacements });

    pushErpNotification({
      roles: ["Student"],
      branch: cand?.branch || "Pune",
      type: "industry",
      title: `Offer Letter Released: ${payload.roleTitle}`,
      message: `${profile?.name || "Partner Company"} issued an offer (${payload.compensation}). Review it in Offer Letters.`,
      recipientCodes: [payload.candidateId, String(payload.candidateId).replace(/^STU-/i, "STL-")],
      recipientNames: cand?.name ? [cand.name] : [],
    });
    pushNotification(
      "Candidate",
      `Offer released to ${cand?.name || payload.candidateId}`,
      `${payload.roleTitle} · ${payload.compensation}`,
      "industry-offers",
    );
    notify("Offer details released.");
  };

  const updateOfferStatus = async (offerId, status) => {
    const existing = offers.find((o) => o.id === offerId);
    if (!existing) return;
    const next = { ...existing, status };
    await saveOfferApi(next, false);
    const nextOffers = offers.map((o) => (o.id === offerId ? next : o));
    setOffers(nextOffers);
    persistWorkspace({ offers: nextOffers });

    if (status === "Accepted" && existing.applicationId) {
      await updateApplicationStage(
        existing.applicationId,
        "Joined",
        "Offer accepted and candidate marked Joined.",
      );
    } else if (status === "Declined" && existing.applicationId) {
      await updateApplicationStage(
        existing.applicationId,
        "Rejected",
        "Candidate declined the released offer.",
      );
    } else {
      notify(`Offer ${offerId} marked as ${status}.`);
    }
  };

  const updatePlacement = (id, updates) => {
    const nextPlacements = placements.map((p) =>
      p.id === id ? { ...p, ...updates, lastCheckIn: todayIso() } : p,
    );
    setPlacements(nextPlacements);
    persistWorkspace({ placements: nextPlacements });
    notify("Placement & onboarding progress updated.");
  };

  const saveSkillRequirement = async (payload) => {
    const isNew = !payload.id;
    const record = isNew
      ? {
          ...payload,
          id: `SKL-${701 + skillRequirements.length}`,
          sharedOn: todayIso(),
          academyStatus: "Under Academy Review",
        }
      : payload;

    await saveSkillRequirementApi(record, isNew);
    const nextSkills = isNew
      ? [record, ...skillRequirements]
      : skillRequirements.map((s) => (s.id === record.id ? record : s));
    setSkillRequirements(nextSkills);
    persistWorkspace({ skillRequirements: nextSkills });
    notify(
      isNew
        ? `Skill requirement "${record.skill}" shared with the academy.`
        : `Skill requirement "${record.skill}" updated.`,
    );
  };

  const deleteSkillRequirement = (id) => {
    const nextSkills = skillRequirements.filter((s) => s.id !== id);
    setSkillRequirements(nextSkills);
    persistWorkspace({ skillRequirements: nextSkills });
    notify("Skill requirement removed.");
  };

  const markNotificationRead = (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notify("All notifications marked as read.");
  };

  const sendMessage = async ({ subject, body }) => {
    const newMsg = {
      id: `MSG-${901 + messages.length}`,
      sender: `${profile?.contactPerson || "HR"} (${profile?.name || "Industry Partner"})`,
      role: "Industry Partner",
      subject: subject.trim(),
      body: body.trim(),
      timestamp: nowLabel(),
      direction: "outbound",
    };
    await sendAcademyMessageApi(newMsg);
    const nextMsgs = [newMsg, ...messages];
    setMessages(nextMsgs);
    persistWorkspace({ messages: nextMsgs });
    notify("Message sent to Academy Placement Cell.");
  };

  const toggleCompare = (candidateId) => {
    setCompareIds((prev) => {
      if (prev.includes(candidateId)) {
        return prev.filter((id) => id !== candidateId);
      }
      if (prev.length >= 4) {
        notify("You can compare up to 4 candidates at a time.", "warning");
        return prev;
      }
      notify("Candidate added to comparison list.");
      return [...prev, candidateId];
    });
  };

  const navigate = (pageId) => {
    if (onNavigate) onNavigate(pageId);
  };

  return (
    <IndustryContext.Provider
      value={{
        loading,
        profile,
        opportunities,
        candidates,
        applications,
        interviews,
        offers,
        placements,
        skillRequirements,
        notifications,
        messages,
        compareIds,
        viewingCandidateId,
        setViewingCandidateId,
        toggleCompare,
        navigate,
        notify,
        updateProfile,
        saveOpportunity,
        changeOpportunityStatus,
        deleteOpportunity,
        shortlistCandidate,
        setCandidateDirectStage,
        updateApplicationStage,
        scheduleInterview,
        updateInterview,
        releaseOffer,
        updateOfferStatus,
        updatePlacement,
        saveSkillRequirement,
        deleteSkillRequirement,
        markNotificationRead,
        markAllNotificationsRead,
        sendMessage,
      }}
    >
      {children}
    </IndustryContext.Provider>
  );
}

export function useIndustry() {
  const ctx = useContext(IndustryContext);
  if (!ctx) {
    throw new Error("useIndustry must be used inside IndustryProvider");
  }
  return ctx;
}
