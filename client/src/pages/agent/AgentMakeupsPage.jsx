import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  addDaysStr,
  formatHours,
  formatShortDate,
  getTodayLocal,
} from '../../lib/format.js';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../../components/FeedbackStates.jsx';
import SixCountFields from '../../components/SixCountFields.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

const EMPTY_COUNTS = {
  sent: 0,
  closedNotSent: 0,
  drafted: 0,
  approved: 0,
  approvedNotSent: 0,
  notApproved: 0,
};

export default function AgentMakeupsPage() {
  const { timezone } = useAuth();
  const today = getTodayLocal(timezone);
  const yesterday = addDaysStr(today, -1);

  const [makeups, setMakeups] = useState([]);
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeRequest, setActiveRequest] = useState(null);
  const [workDate, setWorkDate] = useState(today);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, dRes] = await Promise.all([
        apiFetch('/api/makeups'),
        apiFetch('/api/dashboard/agent'),
      ]);
      setMakeups(mRes.makeups || []);
      setBalance(dRes.balance || null);
    } catch (err) {
      setError(err.message || 'Failed to load make-up requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openSubmit = (req) => {
    setActiveRequest(req);
    setWorkDate(today);
    setCounts({ ...EMPTY_COUNTS, sent: req.requestedEmails, approved: req.requestedEmails, drafted: req.requestedEmails });
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeRequest) return;
    setSaving(true);
    setFormError('');
    try {
      await apiFetch(`/api/makeups/${activeRequest.id}/submit`, {
        method: 'PATCH',
        body: {
          workDate,
          closedNotSent: Number(counts.closedNotSent) || 0,
          drafted: Number(counts.drafted) || 0,
          approved: Number(counts.approved) || 0,
          sent: Number(counts.sent) || 0,
          approvedNotSent: Number(counts.approvedNotSent) || 0,
          notApproved: Number(counts.notApproved) || 0,
        },
      });
      setActiveRequest(null);
      await load();
    } catch (err) {
      setFormError(err.message || 'Failed to submit make-up session');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Make-up requests
          </h1>
          <p className="mt-1 text-sm text-muted">
            Counts submitted here are for the make-up session only — do not
            repeat them in your daily report.
          </p>
        </div>

        {balance && (
          <div className="rounded-xl bg-navy px-5 py-3 text-white">
            <p className="text-xs text-slate-300">Outstanding balance</p>
            <p className="text-xl font-bold tabular-nums">
              {formatHours(balance.outstandingHours)}{' '}
              <span className="text-xs font-normal text-slate-300">
                ({balance.outstandingEmails} emails)
              </span>
            </p>
          </div>
        )}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading make-up requests..." />
      ) : makeups.length === 0 ? (
        <EmptyState
          title="No make-up requests"
          description="When an admin asks you to make up shortfall hours, the request will appear here."
        />
      ) : (
        <div className="space-y-4">
          {makeups.map((item) => (
            <section
              key={item.id}
              className="rounded-2xl border border-border bg-surface p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base font-bold text-ink tabular-nums">
                    {item.requestedEmails} emails (
                    {formatHours(item.requestedHours)})
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-xs text-muted">
                  Due {formatShortDate(item.dueDate)}
                  {item.workDate && ` • Worked on ${formatShortDate(item.workDate)}`}
                  {item.status === 'submitted' && ` • Submitted ${item.sent} sent emails`}
                  {item.status === 'approved' &&
                    ` • Credited ${item.creditedEmails} emails (${formatHours(item.creditedHours)})`}
                </p>
                {item.note && (
                  <p className="text-xs text-ink">
                    <span className="text-muted">Admin note:</span> {item.note}
                  </p>
                )}
                {item.reviewNote && (
                  <p className="text-xs text-muted">
                    <strong className="text-ink">Review note:</strong>{' '}
                    {item.reviewNote}
                  </p>
                )}
              </div>

              {item.status === 'requested' && (
                <button
                  type="button"
                  onClick={() => openSubmit(item)}
                  className="shrink-0 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
                >
                  Submit make-up work
                </button>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Submit make-up modal */}
      {activeRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4 my-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Submit make-up session
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Requested: {activeRequest.requestedEmails} emails (
                  {formatHours(activeRequest.requestedHours)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRequest(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas hover:text-ink cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-pending-soft px-3.5 py-2.5 text-xs text-pending leading-relaxed">
              On approval, credit is capped at{' '}
              <strong>min(sent, requested, current outstanding)</strong>. Any
              emails sent above that cap are not paid. Do not repeat these
              emails in your daily report.
            </div>

            <ErrorBanner message={formError} />

            <div>
              <label className="block text-sm font-semibold text-ink">
                Work date
              </label>
              <input
                type="date"
                min={yesterday}
                max={today}
                required
                value={workDate}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === today || v === yesterday) setWorkDate(v);
                }}
                className="mt-1.5 w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <SixCountFields
              values={counts}
              onChange={setCounts}
              disabled={saving}
            />

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActiveRequest(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Submitting...' : 'Submit for approval'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
