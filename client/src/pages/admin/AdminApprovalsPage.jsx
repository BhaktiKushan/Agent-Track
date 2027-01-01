import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api.js';
import { formatDayMonth, formatHours, formatShortDate } from '../../lib/format.js';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../../components/FeedbackStates.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminApprovalsPage() {
  const [filter, setFilter] = useState('pending');
  const [extras, setExtras] = useState([]);
  const [makeups, setMakeups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalAction, setModalAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const extraQs = filter === 'all' ? '' : `?extraStatus=${filter}`;
      const makeupQs =
        filter === 'pending'
          ? '?status=submitted'
          : filter === 'all'
            ? ''
            : `?status=${filter}`;
      const [rRes, mRes] = await Promise.all([
        apiFetch(`/api/reports${extraQs}`),
        apiFetch(`/api/makeups${makeupQs}`),
      ]);
      setExtras((rRes.reports || []).filter((r) => r.extraEmails > 0));
      setMakeups(
        (mRes.makeups || []).filter(
          (m) => filter !== 'pending' || m.status === 'submitted'
        )
      );
      window.dispatchEvent(new Event('agenttrack:refresh-counts'));
    } catch (err) {
      setError(err.message || 'Failed to load approvals');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirm = async (note) => {
    if (!modalAction) return;
    setBusy(true);
    setError('');
    try {
      const { type, id, decision } = modalAction;
      if (type === 'extra') {
        await apiFetch(`/api/reports/${id}/extra-review`, {
          method: 'PATCH',
          body: { decision, note },
        });
      } else {
        await apiFetch(`/api/makeups/${id}/review`, {
          method: 'PATCH',
          body: { decision, note },
        });
      }
      setModalAction(null);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to save review');
      setModalAction(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Approvals
          </h1>
          <p className="mt-1 text-sm text-muted">
            Review extra productivity and make-up submissions before they count
            toward payroll.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          {[
            { id: 'pending', label: 'Pending' },
            { id: 'approved', label: 'Approved' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'all', label: 'All' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                filter === opt.id
                  ? 'bg-navy text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading approval queue..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Extra productivity */}
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-bold text-ink">
              Extra productivity ({extras.length})
            </h2>
            {extras.length === 0 ? (
              <EmptyState
                title="No extra entries"
                description="No extra productivity reports match this status."
              />
            ) : (
              <ul className="divide-y divide-border">
                {extras.map((item) => (
                  <li key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {item.agent?.name}
                        </p>
                        <p className="text-xs text-muted">
                          {item.extraEmails} extra emails (
                          {formatHours(item.extraHours)}) •{' '}
                          {formatShortDate(item.workDate)}
                          {item.isOffDay && ' • Weekly off day'}
                        </p>
                        {item.reviewNote && (
                          <p className="mt-1 text-xs text-muted">
                            Note: <em>{item.reviewNote}</em>
                          </p>
                        )}
                      </div>
                      <StatusBadge status={item.extraStatus} />
                    </div>
                    {item.extraStatus === 'pending' && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModalAction({
                              type: 'extra',
                              id: item.id,
                              title: `Reject ${item.agent?.name}'s extra?`,
                              description: `${item.extraEmails} extra emails on ${formatDayMonth(item.workDate)}.`,
                              decision: 'rejected',
                            })
                          }
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setModalAction({
                              type: 'extra',
                              id: item.id,
                              title: `Approve ${item.agent?.name}'s extra?`,
                              description: `${item.extraEmails} extra emails (${formatHours(item.extraHours)}) on ${formatDayMonth(item.workDate)} will be included in payroll.`,
                              decision: 'approved',
                            })
                          }
                          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover cursor-pointer"
                        >
                          Approve {formatHours(item.extraHours)}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Make-up work */}
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-bold text-ink">
              Make-up submissions ({makeups.length})
            </h2>
            {makeups.length === 0 ? (
              <EmptyState
                title="No make-up entries"
                description="No make-up requests match this status."
              />
            ) : (
              <ul className="divide-y divide-border">
                {makeups.map((item) => (
                  <li key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {item.agent?.name}
                        </p>
                        <p className="text-xs text-muted">
                          Requested {item.requestedEmails} emails
                          {item.workDate && ` • Worked ${formatShortDate(item.workDate)}`}
                          {item.status !== 'requested' &&
                            ` • Submitted ${item.sent} sent`}
                          {item.status === 'approved' &&
                            ` • Credited ${item.creditedEmails}`}
                        </p>
                        {item.note && (
                          <p className="mt-1 text-xs text-muted">
                            Request note: {item.note}
                          </p>
                        )}
                        {item.reviewNote && (
                          <p className="mt-0.5 text-xs text-muted">
                            Review note: <em>{item.reviewNote}</em>
                          </p>
                        )}
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                    {item.status === 'submitted' && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModalAction({
                              type: 'makeup',
                              id: item.id,
                              title: `Reject ${item.agent?.name}'s make-up?`,
                              description: `${item.sent} sent emails against ${item.requestedEmails} requested.`,
                              decision: 'rejected',
                            })
                          }
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setModalAction({
                              type: 'makeup',
                              id: item.id,
                              title: `Approve ${item.agent?.name}'s make-up?`,
                              description: `Credit will be capped at min(sent: ${item.sent}, requested: ${item.requestedEmails}, current outstanding).`,
                              decision: 'approved',
                            })
                          }
                          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover cursor-pointer"
                        >
                          Approve make-up
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ConfirmModal
        open={Boolean(modalAction)}
        title={modalAction?.title || ''}
        description={modalAction?.description || ''}
        confirmLabel={modalAction?.decision === 'approved' ? 'Approve' : 'Reject'}
        confirmVariant={
          modalAction?.decision === 'approved' ? 'primary' : 'danger'
        }
        showNote
        busy={busy}
        onCancel={() => setModalAction(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
