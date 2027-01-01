import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  DAY_NAMES,
  addDaysStr,
  formatHours,
  formatShortDate,
  getTodayLocal,
} from '../../lib/format.js';
import { ErrorBanner, LoadingState } from '../../components/FeedbackStates.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminReportsPage() {
  const { timezone } = useAuth();
  const today = getTodayLocal(timezone);

  const [from, setFrom] = useState(addDaysStr(today, -29));
  const [to, setTo] = useState(today);
  const [agentId, setAgentId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ from, to });
      if (agentId) qs.set('agentId', agentId);
      const res = await apiFetch(`/api/dashboard/performance?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load performance reports');
    } finally {
      setLoading(false);
    }
  }, [from, to, agentId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Performance reports
          </h1>
          <p className="mt-1 text-sm text-muted">
            Team productivity trend, agent comparison, and individual history
            across any date range.
          </p>
        </div>
      </div>

      {/* Range & agent selector */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div>
          <label className="block text-xs font-semibold text-muted">From</label>
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 rounded-lg border border-border px-3 py-2 text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">To</label>
          <input
            type="date"
            value={to}
            min={from}
            max={today}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 rounded-lg border border-border px-3 py-2 text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">
            Focus agent
          </label>
          <select
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            className="mt-1 rounded-lg border border-border px-3 py-2 text-sm text-ink min-w-[180px]"
          >
            <option value="">All active agents</option>
            {(data?.agentComparison || []).map((a) => (
              <option key={a.agentId} value={a.agentId}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setFrom(addDaysStr(today, -6));
              setTo(today);
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
          >
            7d
          </button>
          <button
            type="button"
            onClick={() => {
              setFrom(addDaysStr(today, -29));
              setTo(today);
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
          >
            30d
          </button>
          <button
            type="button"
            onClick={() => {
              setFrom(addDaysStr(today, -44));
              setTo(today);
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
          >
            45d
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Generating charts..." />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Trend chart */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
              <h2 className="text-lg font-bold text-ink">
                {data.singleAgentDetail
                  ? `${data.singleAgentDetail.agent.name} — sent vs target`
                  : 'Team daily sent vs target'}
              </h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.teamTrend}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#e5e9f2" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#5b677e', fontSize: 11 }}
                    />
                    <YAxis tick={{ fill: '#5b677e', fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="sent"
                      name="Emails sent"
                      stroke="#0e7c7b"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="target"
                      name="Target"
                      stroke="#94a3b8"
                      strokeWidth={1.8}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Agent comparison bar chart */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
              <h2 className="text-lg font-bold text-ink">
                Agent comparison (hours)
              </h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.agentComparison}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#e5e9f2" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      tick={{ fill: '#5b677e', fontSize: 10 }}
                      tickFormatter={(v) =>
                        String(v || '').length > 10
                          ? `${String(v).slice(0, 9)}…`
                          : v
                      }
                    />
                    <YAxis tick={{ fill: '#5b677e', fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="productiveHours"
                      name="Productive h"
                      fill="#0e7c7b"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="wasteHours"
                      name="Waste h"
                      fill="#b9382c"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="approvedExtraHours"
                      name="Approved extra h"
                      fill="#6d28d9"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Agent comparison table */}
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold text-muted">
                <tr>
                  <th className="px-5 py-3.5">Agent</th>
                  <th className="px-4 py-3.5">Weekly off</th>
                  <th className="px-4 py-3.5 text-right">Reports</th>
                  <th className="px-4 py-3.5 text-right">Sent</th>
                  <th className="px-4 py-3.5 text-right">Productive h</th>
                  <th className="px-4 py-3.5 text-right">Waste h</th>
                  <th className="px-4 py-3.5 text-right">Extra h</th>
                  <th className="px-4 py-3.5 text-right">Attainment</th>
                  <th className="px-5 py-3.5 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.agentComparison.map((row) => (
                  <tr
                    key={row.agentId}
                    onClick={() =>
                      setAgentId(agentId === row.agentId ? '' : row.agentId)
                    }
                    className={`cursor-pointer hover:bg-canvas/70 ${
                      agentId === row.agentId ? 'bg-blue-50/60' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 font-semibold text-ink">
                      {row.name}
                    </td>
                    <td className="px-4 py-3.5 text-muted">
                      {DAY_NAMES[row.weeklyOffDay]}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {row.reportsSubmitted} / {row.scheduledDays}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {row.totalSent}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-productive">
                      {row.productiveHours.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-waste">
                      {row.wasteHours.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-extra">
                      {row.approvedExtraHours.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                      {row.attainmentPct}%
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums">
                      {formatHours(row.outstandingHours)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Single-agent detail */}
          {data.singleAgentDetail && (
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-ink">
                    {data.singleAgentDetail.agent.name} — daily breakdown
                  </h2>
                  <p className="text-xs text-muted">
                    Weekly off:{' '}
                    {DAY_NAMES[data.singleAgentDetail.agent.weeklyOffDay]} •
                    Outstanding:{' '}
                    {formatHours(data.singleAgentDetail.balance.outstandingHours)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAgentId('')}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                >
                  Clear focus
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b border-border text-xs font-semibold text-muted">
                    <tr>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 px-3">Sent</th>
                      <th className="py-2.5 px-3">Productive</th>
                      <th className="py-2.5 px-3">Waste</th>
                      <th className="py-2.5 px-3">Extra</th>
                      <th className="py-2.5 pl-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.singleAgentDetail.reports.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-4 font-medium text-ink">
                          {formatShortDate(r.workDate)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">{r.sent}</td>
                        <td className="py-2.5 px-3 tabular-nums text-productive">
                          {formatHours(r.productiveHours)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-waste">
                          {formatHours(r.wasteHours)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-extra">
                          {formatHours(r.extraHours)}
                        </td>
                        <td className="py-2.5 pl-3">
                          {r.source === 'absent' ? (
                            <StatusBadge status="absent" />
                          ) : r.extraEmails > 0 ? (
                            <StatusBadge status={r.extraStatus} />
                          ) : (
                            <StatusBadge status="received" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
