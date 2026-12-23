import React, { createContext, useContext, useEffect, useState } from "react";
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

  useEffect(() => {
    let active = true;
    fetchIndustryBundle().then((bundle) => {
      if (!active) return;
      setProfile({
        ...bundle.profile,
        name: loggedInUser?.name || bundle.profile.name,
        contactEmail: loggedInUser?.email || bundle.profile.contactEmail,
      });
      setOpportunities(bundle.opportunities);
      setCandidates(bundle.candidates);
      setApplications(bundle.applications);
      setInterviews(bundle.interviews);
      setOffers(bundle.offers);
      setPlacements(bundle.placements);
      setSkillRequirements(bundle.skillRequirements);
      setNotifications(bundle.notifications);
      setMessages(bundle.messages);
      setLoading(false);
    });
    return () => {
      active = false;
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
    setOpportunities((prev) =>
      isNew ? [record, ...prev] : prev.map((o) => (o.id === record.id ? record : o)),
    );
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
    setOpportunities((prev) => prev.map((o) => (o.id === id ? updated : o)));
    notify(`"${existing.title}" marked as ${status}.`);
  };

  const deleteOpportunity = (id) => {
    setOpportunities((prev) => prev.filter((o) => o.id !== id));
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

    let linkedCandidateId = null;
    let linkedOppId = null;

    setApplications((prev) =>
      prev.map((app) => {
        if (app.id !== appId) return app;
        linkedCandidateId = app.candidateId;
        linkedOppId = app.opportunityId;
        return {
          ...app,
          stage: nextStage,
          remarks: remark?.trim() || app.remarks,
          history: [...app.history, entry],
        };
      }),
    );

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
        setPlacements((prev) => {
          const exists = prev.some((p) => p.candidateId === linkedCandidateId);
          if (exists) {
            return prev.map((p) =>
              p.candidateId === linkedCandidateId
                ? { ...p, joiningStatus: "Joined", lastCheckIn: todayIso() }
                : p,
            );
          }
          return [
            {
              id: `PLC-${601 + prev.length}`,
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
            ...prev,
          ];
        });
      }
    }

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

    setApplications((prev) => [newApp, ...prev]);
    setCandidates((prev) =>
      prev.map((c) =>
        c.id === candidateId && c.placementStatus === "Available"
          ? { ...c, placementStatus: "In Pipeline" }
          : c,
      ),
    );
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

    setApplications((prev) => [newApp, ...prev]);
    if (nextStage === "Selected" || nextStage === "Shortlisted") {
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId && c.placementStatus === "Available"
            ? { ...c, placementStatus: "In Pipeline" }
            : c,
        ),
      );
    }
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
    setInterviews((prev) => [newInt, ...prev]);

    const linkedApp = applications.find(
      (a) =>
        a.id === payload.applicationId ||
        (a.candidateId === payload.candidateId && a.opportunityId === payload.opportunityId),
    );
    if (linkedApp) {
      await updateApplicationStage(
        linkedApp.id,
        "Interview Scheduled",
        `Scheduled ${payload.round} on ${payload.date} at ${payload.time}`,
      );
    } else {
      const cand = candidates.find((c) => c.id === payload.candidateId);
      const actor = profile?.contactPerson || "Industry HR";
      setApplications((prev) => [
        {
          id: `APP-${301 + prev.length}`,
          candidateId: payload.candidateId,
          opportunityId: payload.opportunityId,
          appliedOn: todayIso(),
          stage: "Interview Scheduled",
          matchScore: cand?.academicScore || 85,
          remarks: `${payload.round} scheduled`,
          history: [
            {
              date: todayIso(),
              stage: "Interview Scheduled",
              note: `${payload.round} scheduled on ${payload.date} at ${payload.time}`,
              actor,
            },
          ],
        },
        ...prev,
      ]);
    }

    const cand = candidates.find((c) => c.id === payload.candidateId);
    pushNotification(
      "Interview",
      `Interview scheduled with ${cand?.name || payload.candidateId}`,
      `${payload.round} on ${payload.date} at ${payload.time} (${payload.mode}).`,
      "industry-interviews",
    );
    notify("Interview scheduled successfully.");
  };

  const updateInterview = async (id, updates, outcomeStage) => {
    const existing = interviews.find((i) => i.id === id);
    if (!existing) return;
    const next = { ...existing, ...updates };
    await saveInterviewApi(next, false);
    setInterviews((prev) => prev.map((i) => (i.id === id ? next : i)));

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
    setOffers((prev) => [newOffer, ...prev]);

    if (payload.applicationId) {
      await updateApplicationStage(
        payload.applicationId,
        "Offer Released",
        `Offer released (${payload.compensation}) · Joining ${payload.joiningDate}`,
      );
    }

    const cand = candidates.find((c) => c.id === payload.candidateId);
    setPlacements((prev) => {
      if (prev.some((p) => p.candidateId === payload.candidateId)) return prev;
      return [
        {
          id: `PLC-${601 + prev.length}`,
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
        ...prev,
      ];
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
    setOffers((prev) => prev.map((o) => (o.id === offerId ? next : o)));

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
    setPlacements((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, ...updates, lastCheckIn: todayIso() } : p,
      ),
    );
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
    setSkillRequirements((prev) =>
      isNew ? [record, ...prev] : prev.map((s) => (s.id === record.id ? record : s)),
    );
    notify(
      isNew
        ? `Skill requirement "${record.skill}" shared with the academy.`
        : `Skill requirement "${record.skill}" updated.`,
    );
  };

  const deleteSkillRequirement = (id) => {
    setSkillRequirements((prev) => prev.filter((s) => s.id !== id));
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
    setMessages((prev) => [newMsg, ...prev]);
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
