import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  addDaysStr,
  emailsToHours,
  formatHours,
  formatShortDate,
  getTodayLocal,
} from '../../lib/format.js';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../../components/FeedbackStates.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminOutstandingPage() {
  const { timezone } = useAuth();
  const today = getTodayLocal(timezone);

  const [agents, setAgents] = useState([]);
  const [makeups, setMakeups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestTarget, setRequestTarget] = useState(null);
  const [reqEmails, setReqEmails] = useState(13);
  const [dueDate, setDueDate] = useState(addDaysStr(today, 7));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, mRes] = await Promise.all([
        apiFetch('/api/agents'),
        apiFetch('/api/makeups'),
      ]);
      setAgents((aRes.agents || []).filter((a) => a.status === 'active'));
      setMakeups(mRes.makeups || []);
    } catch (err) {
      setError(err.message || 'Failed to load outstanding balances');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openRequest = (agent) => {
    const avail = agent.balance?.availableToRequestEmails || 0;
    setRequestTarget(agent);
    setReqEmails(Math.min(13, avail) || avail);
    setDueDate(addDaysStr(today, 7));
    setNote('');
    setFormError('');
  };

  const handleCreateMakeup = async (e) => {
    e.preventDefault();
    if (!requestTarget) return;
    setSaving(true);
    setFormError('');
    try {
      await apiFetch('/api/makeups', {
        method: 'POST',
        body: {
          agentId: requestTarget.id,
          requestedEmails: Number(reqEmails),
          dueDate,
          note: note.trim(),
        },
      });
      setRequestTarget(null);
      await load();
    } catch (err) {
      setFormError(err.message || 'Failed to create make-up request');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    try {
      await apiFetch(`/api/makeups/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
      });
      setCancelTarget(null);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to cancel request');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const totalOutstandingEmails = agents.reduce(
    (s, a) => s + (a.balance?.outstandingEmails || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Outstanding hours
          </h1>
          <p className="mt-1 text-sm text-muted">
            Running balance = total shortfall minus approved make-up credits.
            Waste hours remain unchanged as history.
          </p>
        </div>

        <div className="rounded-xl bg-navy px-5 py-3 text-white">
          <p className="text-xs text-slate-300">Team outstanding balance</p>
          <p className="text-xl font-bold text-amber-300 tabular-nums">
            {formatHours(emailsToHours(totalOutstandingEmails))}
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Calculating balances..." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold text-muted">
                <tr>
                  <th className="px-5 py-3.5">Agent</th>
                  <th className="px-4 py-3.5">Total waste</th>
                  <th className="px-4 py-3.5">Approved make-up</th>
                  <th className="px-4 py-3.5">Open requested</th>
                  <th className="px-4 py-3.5">Outstanding</th>
                  <th className="px-4 py-3.5">Available to request</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {agents.map((agent) => {
                  const b = agent.balance || {};
                  return (
                    <tr key={agent.id} className="hover:bg-canvas/50">
                      <td className="px-5 py-3.5 font-semibold text-ink">
                        {agent.name}
                      </td>
                      <td className="px-4 py-3.5 text-waste tabular-nums">
                        {formatHours(b.wasteHours || 0)}
                      </td>
                      <td className="px-4 py-3.5 text-productive tabular-nums">
                        {formatHours(b.approvedMakeupHours || 0)}
                      </td>
                      <td className="px-4 py-3.5 text-ink tabular-nums">
                        {formatHours(b.openRequestedHours || 0)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-ink tabular-nums">
                        {formatHours(b.outstandingHours || 0)}{' '}
                        <span className="text-xs font-normal text-muted">
                          ({b.outstandingEmails || 0})
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-ink tabular-nums">
                        {b.availableToRequestEmails || 0} emails
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={(b.availableToRequestEmails || 0) <= 0}
                          onClick={() => openRequest(agent)}
                          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-40 cursor-pointer"
                        >
                          Request make-up
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-ink">All make-up requests</h2>
            {makeups.length === 0 ? (
              <EmptyState
                title="No make-up requests yet"
                description="Use 'Request make-up' above to assign make-up work to an agent with outstanding shortfall."
              />
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-border text-xs font-semibold text-muted">
                    <tr>
                      <th className="px-5 py-3.5">Agent</th>
                      <th className="px-4 py-3.5">Requested</th>
                      <th className="px-4 py-3.5">Due date</th>
                      <th className="px-4 py-3.5">Work date</th>
                      <th className="px-4 py-3.5">Sent</th>
                      <th className="px-4 py-3.5">Credited</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {makeups.map((item) => (
                      <tr key={item.id} className="hover:bg-canvas/50">
                        <td className="px-5 py-3.5 font-semibold text-ink">
                          {item.agent?.name}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {item.requestedEmails} ({formatHours(item.requestedHours)})
                        </td>
                        <td className="px-4 py-3.5">
                          {formatShortDate(item.dueDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          {item.workDate ? formatShortDate(item.workDate) : '—'}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {item.status === 'requested' || item.status === 'cancelled'
                            ? '—'
                            : item.sent}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-productive font-semibold">
                          {item.status === 'approved' ? item.creditedEmails : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {item.status === 'requested' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(item)}
                              className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-waste hover:bg-waste-soft/40 cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Create make-up request modal */}
      {requestTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateMakeup}
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Request make-up — {requestTarget.name}
                </h2>
                <p className="text-xs text-muted">
                  Available to request:{' '}
                  {requestTarget.balance?.availableToRequestEmails || 0} emails (
                  {formatHours(
                    requestTarget.balance?.availableToRequestHours || 0
                  )}
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestTarget(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ErrorBanner message={formError} />

            <div>
              <label className="block text-xs font-semibold text-ink">
                Emails to make up
              </label>
              <input
                type="number"
                min={1}
                max={requestTarget.balance?.availableToRequestEmails || 1}
                step={1}
                required
                value={reqEmails}
                onChange={(e) => setReqEmails(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums"
              />
              <p className="mt-1 text-xs text-muted">
                Equals {formatHours(emailsToHours(reqEmails))}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Due date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Note (optional)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Instructions for the make-up session..."
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRequestTarget(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Sending...' : 'Send request'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel make-up request?"
        description={
          cancelTarget
            ? `Cancel the open request for ${cancelTarget.requestedEmails} emails from ${cancelTarget.agent?.name}.`
            : ''
        }
        confirmLabel="Cancel request"
        confirmVariant="danger"
        busy={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
