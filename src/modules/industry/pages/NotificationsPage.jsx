import React, { useMemo, useState } from "react";
import {
  Bell,
  CheckCheck,
  Send,
  MessageSquare,
  CalendarClock,
  Briefcase,
  Megaphone,
} from "lucide-react";
import { useIndustry } from "../context/IndustryContext";

const CATEGORY_META = {
  All: { label: "All", icon: Bell },
  Unread: { label: "Unread", icon: Bell },
  Interview: { label: "Interviews", icon: CalendarClock },
  Application: { label: "Applications", icon: Briefcase },
  Academy: { label: "Academy", icon: Megaphone },
};

export default function NotificationsPage({ embedded = false }) {
  const {
    profile,
    notifications,
    messages,
    markNotificationRead,
    markAllNotificationsRead,
    sendMessage,
  } = useIndustry();

  const [filter, setFilter] = useState("All");
  const [topic, setTopic] = useState("General Update");
  const [draft, setDraft] = useState("");

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === "Unread") return !n.read;
      if (filter === "All") return true;
      const kind = (n.type || n.category || "").toLowerCase();
      if (filter === "Academy") {
        return kind.includes("academy") || kind.includes("announcement");
      }
      return kind.includes(filter.toLowerCase());
    });
  }, [notifications, filter]);

  const orderedMessages = useMemo(
    () => [...messages].sort((a, b) => (a.id || "").localeCompare(b.id || "")),
    [messages],
  );

  const handleSend = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    sendMessage({
      subject: topic,
      body: text,
    });
    setDraft("");
  };

  const isCompanyMessage = (msg) => {
    const sender = (msg.sender || "").toLowerCase();
    const contact = (profile?.contactPerson || "").toLowerCase();
    return (
      msg.direction === "outbound" ||
      sender === "me" ||
      sender.includes("recruiter") ||
      (contact && sender.includes(contact))
    );
  };

  return (
    <div
      className={`grid grid-cols-1 gap-4 lg:grid-cols-12 font-['Inter',sans-serif] ${
        embedded ? "" : "mt-1"
      }`}
    >
      {/* Left Pane: Updates & Alerts */}
      <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:col-span-5">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#142B4A]">
              Updates & Alerts
            </h3>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[#3478C8] px-2 py-0.5 text-[10px] font-semibold text-white">
                {unreadCount} new
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3478C8] hover:underline cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-4 py-2.5">
          {Object.entries(CATEGORY_META).map(([key, meta]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                filter === key
                  ? "bg-[#142B4A] text-white"
                  : "bg-[#F3F6FB] text-slate-600 hover:text-[#142B4A]"
              }`}
            >
              {meta.label}
            </button>
          ))}
        </div>

        <div className="max-h-[460px] flex-1 divide-y divide-slate-100 overflow-y-auto px-4 py-1">
          {filteredNotifications.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No updates in this category right now.
            </div>
          ) : (
            filteredNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => !n.read && markNotificationRead(n.id)}
                className={`flex w-full items-start gap-2.5 py-3 text-left transition-colors cursor-pointer ${
                  n.read ? "opacity-80" : "bg-[#F3F6FB]/40 -mx-2 px-2 rounded-xl"
                }`}
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    n.read ? "bg-slate-300" : "bg-[#3478C8]"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#142B4A]">
                      {n.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {n.timestamp || n.time}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                    {n.detail || n.message}
                  </p>
                  {(n.type || n.category) && (
                    <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      {n.type || n.category}
                    </span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Right Pane: WhatsApp-style Academy Placement Chat */}
      <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:col-span-7">
        {/* Chat Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#142B4A] px-4 py-3 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3478C8] text-xs font-bold text-white">
              ST
            </div>
            <div>
              <h3 className="text-sm font-semibold">
                Academy Placement Chat
              </h3>
              <p className="text-[11px] text-[#8EC5F5]">
                Streamline Tech Placement Cell · Direct coordination
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-[#8EC5F5]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Active
          </span>
        </div>

        {/* Message Bubbles */}
        <div className="max-h-[380px] min-h-[280px] flex-1 space-y-3 overflow-y-auto bg-[#F3F6FB] p-4">
          {orderedMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center text-xs text-slate-400">
              <MessageSquare className="mb-2 h-7 w-7 text-[#3478C8]/60" />
              No messages yet. Start a conversation with the Streamline Tech placement team below.
            </div>
          ) : (
            orderedMessages.map((msg) => {
              const mine = isCompanyMessage(msg);
              return (
                <div
                  key={msg.id}
                  className={`flex ${mine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                      mine
                        ? "rounded-br-sm bg-[#3478C8] text-white"
                        : "rounded-bl-sm border border-slate-200/80 bg-white text-[#142B4A]"
                    }`}
                  >
                    <div
                      className={`mb-1 flex items-center justify-between gap-3 text-[10px] font-semibold ${
                        mine ? "text-[#8EC5F5]" : "text-[#3478C8]"
                      }`}
                    >
                      <span>{mine ? "You" : msg.sender || "Academy Team"}</span>
                      {msg.subject && <span>{msg.subject}</span>}
                    </div>
                    <p className="leading-relaxed">{msg.body}</p>
                    <p
                      className={`mt-1 text-right text-[10px] ${
                        mine ? "text-white/75" : "text-slate-400"
                      }`}
                    >
                      {msg.timestamp || msg.date || "Just now"}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Compose Bar */}
        <form
          onSubmit={handleSend}
          className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white p-3"
        >
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            aria-label="Message topic"
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-2.5 py-2 text-xs font-medium text-[#142B4A]"
          >
            <option value="General Update">General</option>
            <option value="Interview Update">Interview</option>
            <option value="Application Status">Application</option>
            <option value="Skill Requirement">Academy Request</option>
          </select>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message to the academy placement team..."
            className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-[#F3F6FB]/70 px-3.5 py-2 text-xs text-[#142B4A] placeholder:text-slate-400 focus:border-[#3478C8] focus:bg-white focus:outline-none"
          />

          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
