import React, { useState } from 'react';
import {
  Bot,
  PhoneCall,
  MessageSquare,
  BellRing,
  CheckCircle2,
  RotateCcw,
  PhoneForwarded,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function AiReminderModule({
  rules,
  logs,
  callbacks,
  students,
  selectedBranch,
  onToggleRule,
  onResolveCallback,
  onToggleConsent,
  onTriggerTestReminder,
  onPlaceLiveCall,
}) {
  const [logStatusFilter, setLogStatusFilter] = useState('All');
  const [testPhone, setTestPhone] = useState('');
  const [testStudentName, setTestStudentName] = useState(students[0]?.name || 'Aarav Kulkarni');
  const [testAmount, setTestAmount] = useState('25000');
  const [testDueDate, setTestDueDate] = useState('2026-12-10');
  const [isCalling, setIsCalling] = useState(false);
  const [lastCallResult, setLastCallResult] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const handlePlaceCallSubmit = async (e) => {
    e.preventDefault();
    if (!testPhone.trim() || !onPlaceLiveCall) return;
    setIsCalling(true);
    try {
      const result = await onPlaceLiveCall({
        phone: testPhone.trim(),
        studentName: testStudentName.trim() || 'Student',
        amount: Number(testAmount) || 25000,
        dueDate: testDueDate || '2026-12-10',
      });
      setLastCallResult(result);
    } finally {
      setIsCalling(false);
    }
  };

  const handleRefreshCallStatus = async () => {
    if (!lastCallResult?.providerRef) return;
    setCheckingStatus(true);
    try {
      const res = await fetch(
        `/api/reminders/call-status/${encodeURIComponent(lastCallResult.providerRef)}`
      );
      const data = await res.json();
      setLastCallResult((prev) => ({
        ...prev,
        liveStatus: data,
      }));
    } catch (err) {
      setLastCallResult((prev) => ({
        ...prev,
        liveStatus: { ok: false, error: err?.message || 'Status lookup failed' },
      }));
    } finally {
      setCheckingStatus(false);
    }
  };

  const matchesBranch = (branch) =>
    selectedBranch === 'All Branches' || branch === selectedBranch;

  const filteredLogs = logs.filter(
    (log) =>
      matchesBranch(log.branch) &&
      (logStatusFilter === 'All' || log.status === logStatusFilter)
  );
  const filteredCallbacks = callbacks.filter((cb) => matchesBranch(cb.branch));
  const filteredStudents = students.filter((s) => matchesBranch(s.branch));

  const getRuleIcon = (index) => {
    const icons = [MessageSquare, PhoneCall, BellRing, CheckCircle2, RotateCcw];
    return icons[index % icons.length];
  };

  return (
    <div className="space-y-6">
      {/* Automated Rule Cards */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#3478C8]" />
              AI Fee Reminder & Follow-up Automation Rules
            </h3>
            <p className="text-xs text-slate-500">
              Trigger-based SMS, WhatsApp, and AI Voice Bot follow-up schedule
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerTestReminder}
            className="rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] transition-colors"
          >
            Simulate AI Follow-up Run
          </button>
        </div>

        {/* Live Bland AI Test Call Console */}
        <form
          onSubmit={handlePlaceCallSubmit}
          className="mb-5 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                Bland AI Live Call Verification
              </p>
              <p className="text-xs text-slate-500">
                Enter your phone number in E.164 format (e.g. +9198XXXXXXXX) to test a live Bland AI voice call
              </p>
            </div>
            {lastCallResult?.providerRef && (
              <button
                type="button"
                onClick={handleRefreshCallStatus}
                disabled={checkingStatus}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 disabled:opacity-60"
              >
                {checkingStatus ? 'Checking...' : 'Refresh Call Status'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
                Destination Phone Number
              </label>
              <input
                type="tel"
                required
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+9198XXXXXXXX"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
                Student Name
              </label>
              <input
                type="text"
                value={testStudentName}
                onChange={(e) => setTestStudentName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
                Pending Fee (INR)
              </label>
              <input
                type="number"
                min="1"
                value={testAmount}
                onChange={(e) => setTestAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={testDueDate}
                onChange={(e) => setTestDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={isCalling}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] disabled:opacity-60 transition-colors"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>{isCalling ? 'Dialing...' : 'Place Bland AI Call'}</span>
              </button>
            </div>
          </div>

          {lastCallResult && (
            <div
              className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs ${
                lastCallResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {lastCallResult.ok ? (
                <div className="space-y-1">
                  <p className="font-semibold">
                    Call dispatched via Bland AI to {lastCallResult.phone} (Call ID:{' '}
                    <span className="font-mono">{lastCallResult.providerRef}</span>)
                  </p>
                  {lastCallResult.liveStatus?.ok && (
                    <p>
                      Live Status: <strong>{lastCallResult.liveStatus.blandStatus}</strong>
                      {lastCallResult.liveStatus.answeredBy
                        ? ` • Answered by: ${lastCallResult.liveStatus.answeredBy}`
                        : ''}
                      {lastCallResult.liveStatus.callLength != null
                        ? ` • Duration: ${lastCallResult.liveStatus.callLength}m`
                        : ''}
                      {lastCallResult.liveStatus.summary
                        ? ` • Summary: ${lastCallResult.liveStatus.summary}`
                        : ''}
                    </p>
                  )}
                  {lastCallResult.liveStatus && !lastCallResult.liveStatus.ok && (
                    <p className="text-rose-700">{lastCallResult.liveStatus.error}</p>
                  )}
                </div>
              ) : (
                <p className="font-semibold">
                  Call failed: {lastCallResult.errorMessage || lastCallResult.error}
                </p>
              )}
            </div>
          )}
        </form>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-5">
          {rules.map((rule, idx) => {
            const Icon = getRuleIcon(idx);
            return (
              <div
                key={rule.id}
                className={`rounded-xl border p-4 transition-all ${
                  rule.enabled
                    ? 'border-[#8EC5F5] bg-[#F3F6FB]'
                    : 'border-slate-200 bg-slate-50 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#8EC5F5]/40 text-[#3478C8]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRule(rule.id)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      rule.enabled ? 'bg-[#3478C8]' : 'bg-slate-300'
                    }`}
                    aria-label={`Toggle ${rule.trigger}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        rule.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[#3478C8]">
                  {rule.trigger}
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#142B4A]">
                  → {rule.action}
                </p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  {rule.description}
                </p>
                <p className="mt-3 text-[11px] font-semibold text-[#142B4A]">
                  {rule.sentCount} triggers executed
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Message & Call Logs + Callback Requests */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Message & Call Logs Table */}
        <div className="xl:col-span-2 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#142B4A]">
                Message & AI Call Logs
              </h3>
              <p className="text-xs text-slate-500">
                Real-time delivery status across SMS, WhatsApp, and AI Voice Calls
              </p>
            </div>
            <select
              value={logStatusFilter}
              onChange={(e) => setLogStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A]"
            >
              <option value="All">All Statuses</option>
              <option value="Delivered">Delivered</option>
              <option value="Failed">Failed</option>
              <option value="Unanswered">Unanswered</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                  <th className="px-3 py-2.5 rounded-l-lg">Student</th>
                  <th className="px-3 py-2.5">Channel</th>
                  <th className="px-3 py-2.5">Trigger Rule</th>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5 rounded-r-lg">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-3 py-3">
                      <p className="font-semibold text-[#142B4A]">{log.studentName}</p>
                      <p className="text-xs text-slate-500">{log.branch}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-[#3478C8]">
                      {log.channel}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{log.rule}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">{log.timestamp}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={log.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Student Callback Requests Queue */}
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-1">
            <PhoneForwarded className="h-4 w-4 text-[#3478C8]" />
            Callback Requests Queue
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Students requesting human accountant follow-up
          </p>

          <div className="space-y-3">
            {filteredCallbacks.map((cb) => (
              <div
                key={cb.id}
                className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#142B4A]">{cb.studentName}</p>
                    <p className="text-xs text-slate-500">
                      {cb.branch} • {cb.phone}
                    </p>
                  </div>
                  <StatusBadge status={cb.status} />
                </div>
                <p className="mt-2 text-xs text-slate-700">{cb.reason}</p>
                <p className="mt-1 text-[11px] font-medium text-[#3478C8]">
                  Preferred: {cb.preferredTime}
                </p>
                {cb.status === 'Open' && (
                  <button
                    type="button"
                    onClick={() => onResolveCallback(cb.id)}
                    className="mt-2.5 w-full rounded-lg bg-[#3478C8] py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                  >
                    Mark Callback Resolved
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reminder Consent Toggles */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <h3 className="text-base font-bold text-[#142B4A] mb-1">
          Student Reminder Consent Preferences
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          DND & communication channel opt-in settings synced with AI Reminder Engine
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-2.5 rounded-l-lg">Student</th>
                <th className="px-4 py-2.5">Branch</th>
                <th className="px-4 py-2.5">SMS Consent</th>
                <th className="px-4 py-2.5">WhatsApp Consent</th>
                <th className="px-4 py-2.5 rounded-r-lg">AI Voice Call Consent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((student) => (
                <tr key={student.id} className="hover:bg-[#8EC5F5]/10">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#142B4A]">{student.name}</p>
                    <p className="text-xs text-slate-500">{student.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{student.branch}</td>
                  {(['sms', 'whatsapp', 'voiceCall']).map((channel) => {
                    const enabled = student.consent[channel];
                    return (
                      <td key={channel} className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onToggleConsent(student.id, channel)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                            enabled
                              ? 'bg-[#8EC5F5]/35 text-[#142B4A]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              enabled ? 'bg-[#3478C8]' : 'bg-slate-400'
                            }`}
                          />
                          {enabled ? 'Opted In' : 'Opted Out'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
