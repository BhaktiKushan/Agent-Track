import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  formatDayMonth,
  formatHours,
  formatHoursPlain,
  formatLongDate,
  formatMoney,
  formatMonthName,
  getGreeting,
} from '../../lib/format.js';
import DailyEmailsChart from '../../components/DailyEmailsChart.jsx';
import { ErrorBanner, LoadingState } from '../../components/FeedbackStates.jsx';
import { ShiftUnitGrid } from '../../components/ShiftBars.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AgentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/dashboard/agent');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your dashboard..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const {
    today,
    month,
    target,
    todayIsOffDay,
    todayReport,
    monthSummary,
    balance,
    dailySeries,
    openMakeups,
    recentExtras,
  } = data;

  const todaySent = todayReport ? todayReport.sent : 0;
  const monthName = formatMonthName(month);
  const nextRequested = openMakeups.find((m) => m.status === 'requested');

  const subtitleStatus = todayReport
    ? "Today's report is submitted."
    : todayIsOffDay
      ? 'Today is your weekly off day.'
      : "Today's report is not submitted yet.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            {getGreeting(user?.name)}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {formatLongDate(today)}. {subtitleStatus}
          </p>
        </div>

        <Link
          to={`/agent/submit?date=${today}`}
          className="inline-flex items-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-hover"
        >
          {todayReport ? "Edit today's report" : "Submit today's report"}
        </Link>
      </div>

      {/* Today's 4x13 shift card */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-5">
          <div className="flex items-baseline gap-3">
            <span className="text-5xl font-bold tracking-tight text-ink tabular-nums">
              {todaySent}
            </span>
            <span className="text-base text-muted">
              {todayIsOffDay
                ? 'emails sent on weekly off day'
                : `of ${target} emails sent today`}
            </span>
          </div>

          <div className="flex flex-wrap items-start gap-7">
            <div>
              <p className="text-xl font-bold text-productive tabular-nums">
                {formatHours(todayReport?.productiveHours || 0)}
              </p>
              <p className="text-xs text-muted">Productive</p>
            </div>
            <div>
              <p className="text-xl font-bold text-waste tabular-nums">
                {formatHours(todayReport?.wasteHours || 0)}
              </p>
              <p className="text-xs text-muted">Waste</p>
            </div>
            <div>
              <p className="text-xl font-bold text-extra tabular-nums">
                {formatHours(todayReport?.extraHours || 0)}
              </p>
              <p className="text-xs text-muted">Extra</p>
            </div>
          </div>
        </div>

        <ShiftUnitGrid sent={todaySent} isOffDay={todayIsOffDay} />
      </section>

      {/* Chart + Month summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <h2 className="text-lg font-bold text-ink">
            Daily emails in {monthName}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Target 52. Striped is shortfall, violet is extra.
          </p>
          <div className="mt-4">
            <DailyEmailsChart data={dailySeries} />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">{monthName} so far</h2>
            <dl className="mt-5 space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Regular productive hours</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatHoursPlain(monthSummary.regularProductiveHours)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Approved extra hours</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatHoursPlain(monthSummary.approvedExtraHours)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Approved make-up hours</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatHoursPlain(monthSummary.approvedMakeupHours)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Waste hours</dt>
                <dd className="font-semibold text-waste tabular-nums">
                  {formatHoursPlain(monthSummary.wasteHours)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 border-t border-border pt-5 flex items-end justify-between gap-2">
            <div>
              <p className="text-sm text-muted">Estimated pay</p>
              {monthSummary.pendingPayCents > 0 && (
                <p className="mt-1 text-xs text-pending tabular-nums">
                  +{formatMoney(monthSummary.pendingPayDollars)} pending
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold tracking-tight text-ink tabular-nums">
                {formatMoney(monthSummary.payDollars)}
              </p>
              <p className="text-xs text-muted tabular-nums">
                {formatHoursPlain(monthSummary.payableHours)} payable hours
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Outstanding card + Recent extra approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-navy p-6 text-white shadow-sm flex flex-col justify-between gap-5">
          <div>
            <p className="text-2xl font-bold tabular-nums">
              {formatHours(balance.outstandingHours)} outstanding
            </p>
            <p className="mt-1.5 text-sm text-slate-300">
              {nextRequested
                ? `Admin asked you to make up ${nextRequested.requestedEmails} emails by ${formatDayMonth(nextRequested.dueDate)}.`
                : openMakeups.length > 0
                  ? `${openMakeups.length} make-up submission awaiting admin review.`
                  : balance.outstandingEmails > 0
                    ? `You have ${balance.outstandingEmails} shortfall emails remaining to make up when assigned.`
                    : 'You have no outstanding shortfall balance.'}
            </p>
          </div>

          <div>
            <Link
              to="/agent/makeups"
              className="inline-flex items-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-navy transition hover:bg-slate-100"
            >
              {nextRequested ? 'Submit make-up work' : 'View make-up requests'}
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          {recentExtras.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted py-4">
              No extra productivity entries yet.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentExtras.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-sm"
                >
                  <span className="text-ink">
                    {formatDayMonth(entry.workDate)}, {entry.extraEmails} extra
                    emails
                  </span>
                  <StatusBadge status={entry.extraStatus} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
