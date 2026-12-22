import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  CalendarClock,
  BellRing,
  CheckCircle2,
  RotateCcw,
  PhoneForwarded,
  Send,
  Users,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function AiReminderModule({
  rules,
  logs,
  callbacks,
  students,
  selectedBranch,
  selectedBranchId,
  onToggleRule,
  onResolveCallback,
  onTriggerTestReminder,
  onSendWhatsAppReminder,
  onFetchDueCandidates,
  onBulkSendWhatsApp,
}) {
  const [logStatusFilter, setLogStatusFilter] = useState('All');
  const [testPhone, setTestPhone] = useState(students[0]?.phone || '');
  const [testStudentName, setTestStudentName] = useState(students[0]?.name || 'Aarav Kulkarni');
  const [testAmount, setTestAmount] = useState('25000');
  const [testDueDate, setTestDueDate] = useState('2026-12-18');
  const [testTriggerType, setTestTriggerType] = useState('BEFORE_DUE');
  const [isSending, setIsSending] = useState(false);
  const [lastSendResult, setLastSendResult] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [bulkScope, setBulkScope] = useState('all_due');
  const [bulkCandidates, setBulkCandidates] = useState([]);
  const [selectedInstallmentIds, setSelectedInstallmentIds] = useState([]);
  const [bulkOverridePhone, setBulkOverridePhone] = useState('');
  const [bulkProvider, setBulkProvider] = useState('');
  const [providerStatus, setProviderStatus] = useState(null);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [isBulkSending, setIsBulkSending] = useState(false);
  const [bulkSummary, setBulkSummary] = useState(null);

  useEffect(() => {
    if (!onFetchDueCandidates) return;
    let cancelled = false;
    setLoadingCandidates(true);
    onFetchDueCandidates(bulkScope)
      .then((res) => {
        if (cancelled || !res) return;
        const rows = res.candidates || [];
        setBulkCandidates(rows);
        setSelectedInstallmentIds(rows.map((r) => r.installment_id));
        if (res.providerStatus) setProviderStatus(res.providerStatus);
      })
      .finally(() => {
        if (!cancelled) setLoadingCandidates(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bulkScope, selectedBranch, selectedBranchId]);

  const toggleAllCandidates = () => {
    if (selectedInstallmentIds.length === bulkCandidates.length) {
      setSelectedInstallmentIds([]);
    } else {
      setSelectedInstallmentIds(bulkCandidates.map((c) => c.installment_id));
    }
  };

  const toggleOneCandidate = (id) => {
    setSelectedInstallmentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkSendClick = async () => {
    if (!onBulkSendWhatsApp || selectedInstallmentIds.length === 0) return;
    setIsBulkSending(true);
    try {
      const res = await onBulkSendWhatsApp({
        scope: bulkScope,
        installmentIds: selectedInstallmentIds,
        overridePhone: bulkOverridePhone,
        provider: bulkProvider,
        candidates: bulkCandidates,
      });
      setBulkSummary(res);
    } finally {
      setIsBulkSending(false);
    }
  };

  const formattedPreviewAmount = `₹${Number(testAmount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const messagePreview =
    testTriggerType === 'ON_DUE'
      ? `Hello ${testStudentName.trim() || 'Student'}, your fee installment of ${formattedPreviewAmount} is due TODAY (${testDueDate || 'N/A'}). Please complete the payment today to avoid any late fee. - Streamline Tech Academy`
      : `Hello ${testStudentName.trim() || 'Student'}, gentle reminder that your fee installment of ${formattedPreviewAmount} is due in 3 days on ${testDueDate || 'N/A'}. Please plan your payment on time. - Streamline Tech Academy`;

  const handleSendWhatsAppSubmit = async (e) => {
    e.preventDefault();
    if (!testPhone.trim() || !onSendWhatsAppReminder) return;
    setIsSending(true);
    try {
      const result = await onSendWhatsAppReminder({
        phone: testPhone.trim(),
        studentName: testStudentName.trim() || 'Student',
        amount: Number(testAmount) || 25000,
        dueDate: testDueDate || '2026-12-18',
        triggerType: testTriggerType,
      });
      setLastSendResult(result);
    } finally {
      setIsSending(false);
    }
  };

  const handleRefreshDeliveryStatus = async () => {
    if (!lastSendResult?.providerRef?.startsWith('MM') && !lastSendResult?.providerRef?.startsWith('SM')) {
      return;
    }
    setCheckingStatus(true);
    try {
      const res = await fetch(
        `/api/reminders/whatsapp-status/${encodeURIComponent(lastSendResult.providerRef)}`
      );
      const data = await res.json();
      setLastSendResult((prev) => ({
        ...prev,
        liveStatus: data,
      }));
    } catch (err) {
      setLastSendResult((prev) => ({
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

  const getRuleIcon = (index) => {
    const icons = [MessageSquare, CalendarClock, BellRing, CheckCircle2, RotateCcw];
    return icons[index % icons.length];
  };

  return (
    <div className="space-y-6">
      {/* Automated Rule Cards */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[#3478C8]" />
              WhatsApp & SMS Fee Reminder Automation Rules
            </h3>
            <p className="text-xs text-slate-500">
              Automated WhatsApp fee reminders sent 3 days before due date and on the due date
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerTestReminder}
            className="rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] transition-colors"
          >
            Run Due-Date WhatsApp Check
          </button>
        </div>

        {/* WhatsApp Reminder Dispatch Console */}
        <form
          onSubmit={handleSendWhatsAppSubmit}
          className="mb-5 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                WhatsApp Fee Reminder Dispatch
              </p>
              <p className="text-xs text-slate-500">
                Send a WhatsApp reminder (3 days before due date or on due date) to any student phone number
              </p>
            </div>
            {(lastSendResult?.providerRef?.startsWith('MM') ||
              lastSendResult?.providerRef?.startsWith('SM')) && (
              <button
                type="button"
                onClick={handleRefreshDeliveryStatus}
                disabled={checkingStatus}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 disabled:opacity-60"
              >
                {checkingStatus ? 'Checking...' : 'Refresh Delivery Status'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
                Reminder Schedule
              </label>
              <select
                value={testTriggerType}
                onChange={(e) => setTestTriggerType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              >
                <option value="BEFORE_DUE">3 Days Before Due Date</option>
                <option value="ON_DUE">On Due Date (Today)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
                WhatsApp Number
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
                disabled={isSending}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] disabled:opacity-60 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isSending ? 'Sending...' : 'Send WhatsApp'}</span>
              </button>
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700">
            <span className="font-semibold text-[#142B4A]">Message Preview: </span>
            {messagePreview}
          </div>

          {lastSendResult && (
            <div
              className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs ${
                lastSendResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {lastSendResult.ok ? (
                <div className="space-y-1">
                  <p className="font-semibold">
                    WhatsApp reminder{' '}
                    {lastSendResult.sandbox
                      ? 'logged (Sandbox Mode)'
                      : lastSendResult.status === 'Queued'
                      ? 'queued with Twilio'
                      : 'delivered'}{' '}
                    to {lastSendResult.phone} (Ref:{' '}
                    <span className="font-mono">{lastSendResult.providerRef}</span>
                    {lastSendResult.twilioStatus ? ` • Twilio: ${lastSendResult.twilioStatus}` : ''})
                  </p>
                  {lastSendResult.messageContent && (
                    <p className="text-emerald-800">{lastSendResult.messageContent}</p>
                  )}
                  {lastSendResult.liveStatus && (
                    <p className="font-medium">
                      Live Twilio Status:{' '}
                      <strong>{lastSendResult.liveStatus.twilioStatus || 'unknown'}</strong>
                      {lastSendResult.liveStatus.errorMessage
                        ? ` — ${lastSendResult.liveStatus.errorMessage}`
                        : ''}
                    </p>
                  )}
                </div>
              ) : (
                <p className="font-semibold">
                  WhatsApp failed: {lastSendResult.errorMessage || lastSendResult.error}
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

      {/* Bulk Due-Date WhatsApp Reminders */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <Users className="h-5 w-5 text-[#3478C8]" />
              Bulk Due-Date WhatsApp Reminders
            </h3>
            <p className="text-xs text-slate-500">
              Send WhatsApp reminders in bulk to students having pending/upcoming/overdue due dates, or route all alerts to a particular test number
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-[#F3F6FB] px-3 py-1 text-[11px] font-semibold text-[#142B4A]">
              Provider:{' '}
              {providerStatus?.activeProvider === 'callmebot_whatsapp'
                ? 'CallMeBot (Free)'
                : providerStatus?.activeProvider === 'meta_whatsapp_cloud'
                ? 'Meta Cloud API'
                : providerStatus?.activeProvider === 'twilio_whatsapp'
                ? 'Twilio WhatsApp'
                : 'Sandbox / Auto'}
            </span>
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                providerStatus?.autoSchedulerEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              Auto-Scheduler: {providerStatus?.autoSchedulerEnabled ? 'Active' : 'Manual / Off in .env'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 mb-4 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
              Due-Date Filter
            </label>
            <select
              value={bulkScope}
              onChange={(e) => setBulkScope(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A]"
            >
              <option value="all_due">All Unpaid Due Dates ({bulkCandidates.length})</option>
              <option value="due_rules">Rule Matches (3d Before / Today / Overdue)</option>
              <option value="upcoming_3_and_today">3 Days Before & Due Today Only</option>
              <option value="overdue">Overdue Installments Only</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
              Particular Target Number (Optional Override)
            </label>
            <input
              type="tel"
              value={bulkOverridePhone}
              onChange={(e) => setBulkOverridePhone(e.target.value)}
              placeholder="Leave blank to use each student's number"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#142B4A] mb-1">
              WhatsApp Gateway
            </label>
            <select
              value={bulkProvider}
              onChange={(e) => setBulkProvider(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A]"
            >
              <option value="">Auto (.env Setting)</option>
              <option value="callmebot">CallMeBot (Free Alert API)</option>
              <option value="meta">Meta WhatsApp Cloud API</option>
              <option value="twilio">Twilio WhatsApp</option>
              <option value="sandbox">Dry-Run Sandbox</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handleBulkSendClick}
              disabled={isBulkSending || selectedInstallmentIds.length === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {isBulkSending
                  ? 'Sending Bulk...'
                  : `Send Bulk WhatsApp (${selectedInstallmentIds.length})`}
              </span>
            </button>
          </div>
        </div>

        {bulkSummary && (
          <div
            className={`mb-4 rounded-xl border px-4 py-2.5 text-xs ${
              bulkSummary.failed > 0 && bulkSummary.sent === 0
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <p className="font-semibold">
              Bulk Dispatch Result: {bulkSummary.sent} Sent • {bulkSummary.failed} Failed •{' '}
              {bulkSummary.matched} Selected
              {bulkSummary.overriddenRecipient
                ? ` • Routed to ${bulkSummary.overriddenRecipient}`
                : ''}
            </p>
            {bulkSummary.results?.some((r) => !r.ok && r.errorMessage) && (
              <p className="mt-1 text-rose-800">
                Sample error: {bulkSummary.results.find((r) => !r.ok && r.errorMessage)?.errorMessage}
              </p>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-3 py-2.5 rounded-l-lg">
                  <input
                    type="checkbox"
                    checked={
                      bulkCandidates.length > 0 &&
                      selectedInstallmentIds.length === bulkCandidates.length
                    }
                    onChange={toggleAllCandidates}
                    aria-label="Select all due students"
                  />
                </th>
                <th className="px-3 py-2.5">Student</th>
                <th className="px-3 py-2.5">Branch</th>
                <th className="px-3 py-2.5">Installment & Due Date</th>
                <th className="px-3 py-2.5 text-right">Pending</th>
                <th className="px-3 py-2.5">Phone</th>
                <th className="px-3 py-2.5 rounded-r-lg">Schedule Tag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingCandidates ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-xs text-slate-500">
                    Loading due-date installments...
                  </td>
                </tr>
              ) : bulkCandidates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-xs text-slate-500">
                    No pending due-date installments match this branch/filter.
                  </td>
                </tr>
              ) : (
                bulkCandidates.map((item) => (
                  <tr key={item.installment_id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedInstallmentIds.includes(item.installment_id)}
                        onChange={() => toggleOneCandidate(item.installment_id)}
                        aria-label={`Select ${item.student_name}`}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-[#142B4A]">{item.student_name}</p>
                      <p className="text-[11px] text-slate-500">{item.student_code}</p>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{item.branch_name}</td>
                    <td className="px-3 py-2.5 text-xs">
                      <p className="font-medium text-[#142B4A]">{item.installment_label}</p>
                      <p className="text-slate-500 font-mono">{item.due_date}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums text-[#142B4A]">
                      ₹{Number(item.pending_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-mono text-slate-600">
                      {bulkOverridePhone.trim() || item.phone}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.trigger_type === 'AFTER_DUE'
                            ? 'bg-rose-100 text-rose-800'
                            : item.trigger_type === 'ON_DUE'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {item.due_badge}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Message Logs + Callback Requests */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Message Logs Table */}
        <div className="xl:col-span-2 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#142B4A]">
                WhatsApp & SMS Reminder Logs
              </h3>
              <p className="text-xs text-slate-500">
                Real-time delivery status across WhatsApp, SMS, and Email reminders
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

    </div>
  );
}
