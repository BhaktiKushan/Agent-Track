import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  formatHours,
  formatHoursPlain,
  formatMoney,
  formatMonthLabel,
  getRecentMonths,
  getTodayLocal,
} from '../../lib/format.js';
import { ErrorBanner, LoadingState } from '../../components/FeedbackStates.jsx';

export default function AdminPayrollPage() {
  const { timezone } = useAuth();
  const today = getTodayLocal(timezone);
  const currentMonth = today.slice(0, 7);
  const monthOptions = getRecentMonths(currentMonth, 12);

  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/payroll?month=${month}`);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load payroll');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const isCurrentMonth = month === currentMonth;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Payroll</h1>
          <p className="mt-1 text-sm text-muted">
            {isCurrentMonth
              ? `Provisional for ${formatMonthLabel(month)}. Pending work is not paid yet.`
              : `Finalized calculation for ${formatMonthLabel(month)}. Pending work is excluded.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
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

          <a
            href={`/api/payroll?month=${month}&format=csv`}
            className="inline-flex items-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            Export CSV
          </a>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Calculating payroll..." />
      ) : data ? (
        <>
          {/* Dark summary banner */}
          <section className="rounded-2xl bg-navy px-7 py-6 text-white shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
              <div>
                <p className="text-4xl font-bold tracking-tight tabular-nums">
                  {formatMoney(data.summary.payDollars)}
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Payable {isCurrentMonth ? 'so far ' : ''}to{' '}
                  {data.summary.agentCount} agent
                  {data.summary.agentCount === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <p className="text-2xl font-bold text-productive-bright tabular-nums">
                  {formatHours(data.summary.payableHours)}
                </p>
                <p className="mt-1 text-xs text-slate-300">Payable hours</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-amber-300 tabular-nums">
                  {formatHours(data.summary.pendingHours)}
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Waiting for approval ({formatMoney(data.summary.pendingPayDollars)})
                </p>
              </div>
            </div>
          </section>

          {/* Breakdown table */}
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold text-muted">
                <tr>
                  <th className="px-5 py-3.5">Agent</th>
                  <th className="px-4 py-3.5 text-right">Scheduled h</th>
                  <th className="px-4 py-3.5 text-right">Rate per h</th>
                  <th className="px-4 py-3.5 text-right">Regular h</th>
                  <th className="px-4 py-3.5 text-right">Extra h</th>
                  <th className="px-4 py-3.5 text-right">Make-up h</th>
                  <th className="px-4 py-3.5 text-right">Payable h</th>
                  <th className="px-4 py-3.5 text-right">Pay</th>
                  <th className="px-5 py-3.5 text-right">Pending h</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-8 text-center text-muted">
                      No agents scheduled for this month.
                    </td>
                  </tr>
                ) : (
                  data.rows.map((row) => (
                    <tr key={row.agentId} className="hover:bg-canvas/50">
                      <td className="px-5 py-3.5 font-semibold text-ink">
                        {row.name}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {row.scheduledHours}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-muted">
                        ${row.hourlyRateDollars.toFixed(4)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {formatHoursPlain(row.regularProductiveHours)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {formatHoursPlain(row.approvedExtraHours)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {formatHoursPlain(row.approvedMakeupHours)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {formatHoursPlain(row.payableHours)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold tabular-nums text-ink">
                        {formatMoney(row.payDollars)}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-pending">
                        {formatHoursPlain(row.pendingHours)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.rows.length > 0 && (
                <tfoot className="border-t-2 border-ink bg-canvas/50 font-bold text-ink">
                  <tr>
                    <td className="px-5 py-3.5">Total</td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {data.summary.scheduledHours}
                    </td>
                    <td className="px-4 py-3.5" />
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {formatHoursPlain(data.summary.regularProductiveHours)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {formatHoursPlain(data.summary.approvedExtraHours)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {formatHoursPlain(data.summary.approvedMakeupHours)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {formatHoursPlain(data.summary.payableHours)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {formatMoney(data.summary.payDollars)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums">
                      {formatHoursPlain(data.summary.pendingHours)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <p className="text-xs text-muted max-w-2xl leading-relaxed">
            Pay = round($150 &times; payable emails &divide; monthly target
            emails), rounded once at the end. Monthly target depends on each
            agent&apos;s weekly off day.
          </p>
        </>
      ) : null}
    </div>
  );
}
