import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  addDaysStr,
  formatHours,
  formatMonthLabel,
  formatShortDate,
  getRecentMonths,
  getTodayLocal,
} from '../../lib/format.js';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../../components/FeedbackStates.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AgentHistoryPage() {
  const { timezone } = useAuth();
  const today = getTodayLocal(timezone);
  const yesterday = addDaysStr(today, -1);
  const currentMonth = today.slice(0, 7);
  const monthOptions = getRecentMonths(currentMonth, 12);

  const [month, setMonth] = useState(currentMonth);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/reports/mine?month=${month}`);
      setReports(res.reports || []);
    } catch (err) {
      setError(err.message || 'Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = (report) =>
    report.source === 'agent' &&
    (report.workDate === today || report.workDate === yesterday) &&
    report.extraStatus !== 'approved' &&
    report.extraStatus !== 'rejected';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">History</h1>
          <p className="mt-1 text-sm text-muted">
            Your submitted daily reports, approval statuses, and edit notes.
          </p>
        </div>

        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink focus:border-brand focus:outline-none"
        >
          {monthOptions.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading history..." />
      ) : reports.length === 0 ? (
        <EmptyState
          title="No reports for this month"
          description="Submit your daily shift report to see your hours and approval status here."
          action={
            <Link
              to="/agent/submit"
              className="inline-flex rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              Submit report
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-border text-xs font-semibold text-muted">
              <tr>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-4 py-3.5">Sent</th>
                <th className="px-4 py-3.5">Productive</th>
                <th className="px-4 py-3.5">Waste</th>
                <th className="px-4 py-3.5">Extra</th>
                <th className="px-4 py-3.5">Extra status</th>
                <th className="px-4 py-3.5">Source</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reports.map((report) => {
                const isExpanded = expandedId === report.id;
                return (
                  <Fragment key={report.id}>
                    <tr className="hover:bg-canvas/60">
                      <td className="px-5 py-3.5 font-medium text-ink">
                        {formatShortDate(report.workDate)}
                        {report.isOffDay && (
                          <span className="ml-2 text-xs text-muted">(Off)</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink tabular-nums">
                        {report.sent}
                      </td>
                      <td className="px-4 py-3.5 text-productive tabular-nums">
                        {formatHours(report.productiveHours)}
                      </td>
                      <td className="px-4 py-3.5 text-waste tabular-nums">
                        {formatHours(report.wasteHours)}
                      </td>
                      <td className="px-4 py-3.5 text-extra tabular-nums">
                        {formatHours(report.extraHours)}
                      </td>
                      <td className="px-4 py-3.5">
                        {report.extraEmails > 0 ? (
                          <StatusBadge status={report.extraStatus} />
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={report.source === 'absent' ? 'absent' : 'received'}
                          label={report.source === 'absent' ? 'Absent' : 'Agent'}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {canEdit(report) && (
                            <Link
                              to={`/agent/submit?date=${report.workDate}`}
                              className="text-xs font-semibold text-brand hover:underline"
                            >
                              Edit
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : report.id)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-muted hover:text-ink cursor-pointer"
                          >
                            Details
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-canvas/70">
                        <td colSpan={8} className="px-6 py-4 text-xs">
                          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 mb-3">
                            <div>
                              <span className="text-muted">Closed (not sent)</span>
                              <p className="font-semibold text-ink tabular-nums">
                                {report.closedNotSent}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted">Drafted</span>
                              <p className="font-semibold text-ink tabular-nums">
                                {report.drafted}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted">Approved</span>
                              <p className="font-semibold text-ink tabular-nums">
                                {report.approved}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted">Sent</span>
                              <p className="font-semibold text-ink tabular-nums">
                                {report.sent}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted">Approved, don&apos;t send</span>
                              <p className="font-semibold text-ink tabular-nums">
                                {report.approvedNotSent}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted">Not approved</span>
                              <p className="font-semibold text-ink tabular-nums">
                                {report.notApproved}
                              </p>
                            </div>
                          </div>

                          {report.reviewNote && (
                            <p className="text-muted">
                              <strong className="text-ink">Review note:</strong>{' '}
                              {report.reviewNote}
                            </p>
                          )}

                          {report.history?.length > 0 && (
                            <div className="mt-3 border-t border-border pt-3 space-y-1.5">
                              <p className="font-semibold text-ink">Edit history</p>
                              {report.history.map((entry, idx) => (
                                <p key={idx} className="text-muted">
                                  {entry.editedByName} ({entry.editedByRole}) changed
                                  sent from {entry.before.sent} to {entry.after.sent} —{' '}
                                  <em>{entry.reason}</em>
                                </p>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
