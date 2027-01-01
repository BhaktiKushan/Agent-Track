import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../../lib/api.js';
import {
  formatDayMonth,
  formatHours,
  formatHoursPlain,
  formatLongDate,
} from '../../lib/format.js';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import { ErrorBanner, LoadingState } from '../../components/FeedbackStates.jsx';
import { CompactShiftBar } from '../../components/ShiftBars.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalAction, setModalAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/dashboard/admin');
      setData(res);
      window.dispatchEvent(new Event('agenttrack:refresh-counts'));
    } catch (err) {
      setError(err.message || 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirmReview = async (note) => {
    if (!modalAction) return;
    setBusy(true);
    setError('');
    try {
      const { item, decision } = modalAction;
      if (item.type === 'extra') {
        await apiFetch(`/api/reports/${item.id}/extra-review`, {
          method: 'PATCH',
          body: { decision, note },
        });
      } else {
        await apiFetch(`/api/makeups/${item.id}/review`, {
          method: 'PATCH',
          body: { decision, note },
        });
      }
      setModalAction(null);
      await load();
    } catch (err) {
      setError(err.message || 'Review failed');
      setModalAction(null);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading team overview..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const { today, summary, teamRows, approvals, coverage } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Team today
          </h1>
          <p className="mt-1 text-sm text-muted">
            {formatLongDate(today)}
            {summary.missingLast14Count > 0 && (
              <>
                {' '}
                •{' '}
                <Link
                  to="/admin/productivity?tab=missing"
                  className="font-medium text-waste hover:underline"
                >
                  {summary.missingLast14Count} missing report
                  {summary.missingLast14Count === 1 ? '' : 's'}
                </Link>
              </>
            )}
            {summary.pendingAgentsCount > 0 && (
              <>
                {' '}
                •{' '}
                <Link
                  to="/admin/agents"
                  className="font-medium text-brand hover:underline"
                >
                  {summary.pendingAgentsCount} pending agent
                  {summary.pendingAgentsCount === 1 ? '' : 's'}
                </Link>
              </>
            )}
          </p>
        </div>

        <Link
          to="/admin/agents?new=1"
          className="inline-flex items-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-hover"
        >
          Add agent
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Dark KPI Banner */}
      <section className="rounded-2xl bg-navy px-6 py-5 text-white shadow-sm">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          <div>
            <p className="text-3xl font-bold tabular-nums">
              {summary.receivedToday} of {summary.expectedToday}
            </p>
            <p className="mt-1 text-xs text-slate-300">Reports received</p>
          </div>
          <div>
            <p className="text-3xl font-bold tabular-nums">
              {summary.emailsSentToday}
            </p>
            <p className="mt-1 text-xs text-slate-300">Emails sent</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-productive-bright tabular-nums">
              {formatHoursPlain(summary.productiveHoursToday)}
            </p>
            <p className="mt-1 text-xs text-slate-300">Productive hours</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-red-300 tabular-nums">
              {formatHoursPlain(summary.wasteHoursToday)}
            </p>
            <p className="mt-1 text-xs text-slate-300">Waste hours</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-amber-300 tabular-nums">
              {formatHoursPlain(summary.outstandingHoursAllAgents)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Outstanding hours, all agents
            </p>
          </div>
        </div>
      </section>

      {/* Team today table */}
      <section className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-border text-xs font-semibold text-ink">
            <tr>
              <th className="px-5 py-3.5">Agent</th>
              <th className="px-4 py-3.5">Sent</th>
              <th className="px-4 py-3.5">Shift</th>
              <th className="px-4 py-3.5">Productive</th>
              <th className="px-4 py-3.5">Waste</th>
              <th className="px-4 py-3.5">Outstanding</th>
              <th className="px-5 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {teamRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-muted">
                  No active agents yet. Add or activate an agent to get started.
                </td>
              </tr>
            ) : (
              teamRows.map((row) => (
                <tr key={row.agentId} className="hover:bg-canvas/50">
                  <td className="px-5 py-3.5 font-semibold text-ink">
                    {row.name}
                  </td>
                  <td className="px-4 py-3.5 text-ink tabular-nums">
                    {row.sent !== null ? row.sent : 'None'}
                  </td>
                  <td className="px-4 py-3.5">
                    <CompactShiftBar
                      sent={row.sent}
                      isOffDay={row.isOffDay}
                      status={row.status}
                    />
                  </td>
                  <td className="px-4 py-3.5 text-ink tabular-nums">
                    {formatHours(row.productiveHours)}
                  </td>
                  <td className="px-4 py-3.5 text-ink tabular-nums">
                    {formatHours(row.wasteHours)}
                  </td>
                  <td className="px-4 py-3.5 text-ink tabular-nums">
                    {formatHours(row.outstandingHours)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Bottom 2-column: Approvals + 7-day coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-bold text-ink">
              Waiting for your approval
            </h2>
            {approvals.length > 0 && (
              <Link
                to="/admin/approvals"
                className="text-xs font-semibold text-brand hover:underline"
              >
                View all
              </Link>
            )}
          </div>

          {approvals.length === 0 ? (
            <p className="text-sm text-muted py-4">
              All extra productivity and make-up submissions are reviewed.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {approvals.slice(0, 6).map((item) => (
                <li
                  key={`${item.type}-${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {item.agentName}
                    </p>
                    <p className="text-xs text-muted">
                      {item.type === 'extra'
                        ? `${item.emails} extra emails, ${formatDayMonth(item.workDate)}`
                        : `${item.emails} make-up emails, ${formatDayMonth(item.workDate)}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setModalAction({ item, decision: 'rejected' })
                      }
                      className="rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-canvas cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setModalAction({ item, decision: 'approved' })
                      }
                      className="rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover cursor-pointer"
                    >
                      Approve {formatHours(item.hours)}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <h2 className="text-lg font-bold text-ink">Seven-day coverage</h2>
          <p className="mt-0.5 text-xs text-muted">Agents working each day</p>

          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {coverage.map((day) => (
              <div
                key={day.dayOfWeek}
                title={
                  day.offAgents.length > 0
                    ? `Off: ${day.offAgents.join(', ')}`
                    : 'All active agents scheduled'
                }
                className={`rounded-xl border px-1 py-2.5 text-center ${
                  day.isToday
                    ? 'border-navy bg-navy text-white'
                    : 'border-border bg-surface text-ink'
                }`}
              >
                <p
                  className={`text-[11px] font-medium ${
                    day.isToday ? 'text-slate-300' : 'text-muted'
                  }`}
                >
                  {day.label}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {day.scheduledAgents}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ConfirmModal
        open={Boolean(modalAction)}
        title={
          modalAction?.decision === 'approved'
            ? `Approve ${modalAction?.item.type === 'extra' ? 'extra productivity' : 'make-up work'}?`
            : `Reject ${modalAction?.item.type === 'extra' ? 'extra productivity' : 'make-up work'}?`
        }
        description={
          modalAction
            ? `${modalAction.item.agentName} • ${modalAction.item.emails} ${modalAction.item.type === 'extra' ? 'extra' : 'make-up'} emails (${formatDayMonth(modalAction.item.workDate)}).`
            : ''
        }
        confirmLabel={
          modalAction?.decision === 'approved' ? 'Approve' : 'Reject'
        }
        confirmVariant={
          modalAction?.decision === 'approved' ? 'primary' : 'danger'
        }
        showNote
        busy={busy}
        onCancel={() => setModalAction(null)}
        onConfirm={handleConfirmReview}
      />
    </div>
  );
}
