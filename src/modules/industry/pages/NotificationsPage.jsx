import React, { useState } from "react";
import { Bell, CheckCheck, Send, MessageSquare } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";

export default function NotificationsPage({ embedded = false }) {
  const {
    notifications,
    messages,
    markNotificationRead,
    markAllNotificationsRead,
    sendMessage,
    navigate,
  } = useIndustry();

  const [typeFilter, setTypeFilter] = useState("All");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filtered = notifications.filter(
    (n) => typeFilter === "All" || n.type === typeFilter,
  );

  const handleSend = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    await sendMessage({ subject, body });
    setSubject("");
    setBody("");
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <IndustryHeader
          title="Notifications & Communication"
          subtitle="Track application alerts, interview reminders, academy announcements, and placement cell correspondence."
          actions={
            unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
              >
                <CheckCheck className="h-3.5 w-3.5 text-[#3478C8]" />
                Mark All Read ({unreadCount})
              </button>
            )
          }
        />
      )}

      {embedded && unreadCount > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#3478C8]" />
            Mark All Read ({unreadCount})
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Notifications Feed */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#3478C8]" />
              Alerts &amp; Announcements
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {["All", "Application", "Interview", "Candidate", "Academy", "Announcement"].map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      typeFilter === t
                        ? "bg-[#142B4A] text-white"
                        : "bg-[#F3F6FB] text-slate-600 hover:bg-[#8EC5F5]/25"
                    }`}
                  >
                    {t}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {filtered.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 text-xs transition-colors ${
                  n.read
                    ? "border-slate-200 bg-white"
                    : "border-[#8EC5F5] bg-[#F3F6FB]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusPill status={n.type === "Announcement" ? "Open" : "Sent"} />
                    <span className="font-bold text-[#142B4A]">{n.title}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">{n.timestamp}</span>
                </div>
                <p className="text-slate-600 mt-1.5">{n.detail}</p>
                <div className="mt-2.5 flex items-center gap-3">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="font-semibold text-[#3478C8] hover:underline"
                    >
                      Mark as read
                    </button>
                  )}
                  {n.targetPage && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        navigate(n.targetPage);
                      }}
                      className="font-semibold text-[#142B4A] hover:underline"
                    >
                      Open section →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Academy Communication History & Composer */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleSend}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3"
          >
            <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#3478C8]" />
              Message Academy Placement Cell
            </h3>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (e.g., Request Pune interview room)"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
            <textarea
              rows={3}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message to the SkillBridge placement coordinator..."
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <Send className="h-3.5 w-3.5" />
                Send Message
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Communication History ({messages.length})
            </h3>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 text-xs ${
                    m.direction === "outbound"
                      ? "border-[#8EC5F5] bg-[#F3F6FB]"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#142B4A]">{m.sender}</span>
                    <span className="text-[10px] text-slate-400">{m.timestamp}</span>
                  </div>
                  <p className="font-semibold text-[#3478C8] mt-1">{m.subject}</p>
                  <p className="text-slate-600 mt-1">{m.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
