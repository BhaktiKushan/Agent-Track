import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  addDaysStr,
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
import SixCountFields from '../../components/SixCountFields.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminProductivityPage() {
  const { timezone } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const today = getTodayLocal(timezone);

  const [tab, setTab] = useState(
    searchParams.get('tab') === 'missing' ? 'missing' : 'reports'
  );
  const [agents, setAgents] = useState([]);
  const [agentId, setAgentId] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [reports, setReports] = useState([]);
  const [missing, setMissing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(null);
  const [editCounts, setEditCounts] = useState({});
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [absentTarget, setAbsentTarget] = useState(null);
  const [markingAbsent, setMarkingAbsent] = useState(false);

  const switchTab = (next) => {
    setTab(next);
    if (next === 'missing') setSearchParams({ tab: 'missing' }, { replace: true });
    else setSearchParams({}, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (agentId) qs.set('agentId', agentId);
      if (dateFilter) qs.set('date', dateFilter);

      const missingQs = new URLSearchParams();
      if (agentId) missingQs.set('agentId', agentId);
      if (dateFilter) {
        missingQs.set('date', dateFilter);
      } else {
        missingQs.set('from', addDaysStr(today, -13));
        missingQs.set('to', today);
      }

      const [aRes, rRes, mRes] = await Promise.all([
        apiFetch('/api/agents'),
        apiFetch(`/api/reports?${qs.toString()}`),
        apiFetch(`/api/reports/missing?${missingQs.toString()}`),
      ]);
      setAgents(aRes.agents || []);
      setReports(rRes.reports || []);
      setMissing(mRes.missing || []);
    } catch (err) {
      setError(err.message || 'Failed to load daily productivity');
    } finally {
      setLoading(false);
    }
  }, [agentId, dateFilter, today]);

  useEffect(() => {
    load();
  }, [load]);

  const openCorrect = (report) => {
    setEditing(report);
    setEditCounts({
      sent: report.sent,
      closedNotSent: report.closedNotSent,
      drafted: report.drafted,
      approved: report.approved,
      approvedNotSent: report.approvedNotSent,
      notApproved: report.notApproved,
    });
    setEditReason('');
    setEditError('');
  };

  const handleSaveCorrection = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setEditError('');
    try {
      await apiFetch(`/api/reports/${editing.id}`, {
        method: 'PATCH',
        body: {
          closedNotSent: Number(editCounts.closedNotSent) || 0,
          drafted: Number(editCounts.drafted) || 0,
          approved: Number(editCounts.approved) || 0,
          sent: Number(editCounts.sent) || 0,
          approvedNotSent: Number(editCounts.approvedNotSent) || 0,
          notApproved: Number(editCounts.notApproved) || 0,
          reason: editReason.trim(),
        },
      });
      setEditing(null);
      window.dispatchEvent(new Event('agenttrack:refresh-counts'));
      await load();
    } catch (err) {
      setEditError(err.message || 'Failed to save correction');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmAbsent = async (note) => {
    if (!absentTarget) return;
    setMarkingAbsent(true);
    setError('');
    try {
      await apiFetch('/api/reports/absent', {
        method: 'POST',
        body: {
          agentId: absentTarget.agentId,
          workDate: absentTarget.workDate,
          reason: note || 'Marked absent by admin',
        },
      });
      setAbsentTarget(null);
      await load();
    } catch (err) {
      setError(err.message || 'Could not mark absent');
      setAbsentTarget(null);
    } finally {
      setMarkingAbsent(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Daily productivity
          </h1>
          <p className="mt-1 text-sm text-muted">
            Inspect submitted reports, correct counts with an audit reason, and
            mark closed missing days absent.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => switchTab('reports')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'reports' ? 'bg-navy text-white' : 'text-muted hover:text-ink'
            }`}
          >
            Reports ({reports.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('missing')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'missing' ? 'bg-navy text-white' : 'text-muted hover:text-ink'
            }`}
          >
            Missing ({missing.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div>
          <label className="block text-xs font-semibold text-muted">Date</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="mt-1 rounded-lg border border-border px-3 py-2 text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">Agent</label>
          <select
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            className="mt-1 rounded-lg border border-border px-3 py-2 text-sm text-ink min-w-[180px]"
          >
            <option value="">All agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        {(dateFilter || agentId) && (
          <button
            type="button"
            onClick={() => {
              setDateFilter('');
              setAgentId('');
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading productivity records..." />
      ) : tab === 'reports' ? (
        reports.length === 0 ? (
          <EmptyState
            title="No reports match your filter"
            description="Try clearing the date or agent filter."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold text-muted">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Agent</th>
                  <th className="px-4 py-3.5">Sent</th>
                  <th className="px-4 py-3.5">Productive</th>
                  <th className="px-4 py-3.5">Waste</th>
                  <th className="px-4 py-3.5">Extra</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-canvas/50">
                    <td className="px-5 py-3.5 font-medium text-ink">
                      {formatShortDate(report.workDate)}
                      {report.isOffDay && (
                        <span className="ml-1.5 text-xs text-muted">(Off)</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-ink">
                      {report.agent?.name || 'Agent'}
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
                      {report.source === 'absent' ? (
                        <StatusBadge status="absent" />
                      ) : report.extraEmails > 0 ? (
                        <StatusBadge status={report.extraStatus} />
                      ) : (
                        <StatusBadge status="received" />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openCorrect(report)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas cursor-pointer"
                      >
                        Correct
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : missing.length === 0 ? (
        <EmptyState
          title="No missing reports"
          description="Every scheduled shift in this window has a report submitted."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="border-b border-border text-xs font-semibold text-muted">
              <tr>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-4 py-3.5">Agent</th>
                <th className="px-4 py-3.5">Submission window</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {missing.map((item) => (
                <tr
                  key={`${item.agentId}-${item.workDate}`}
                  className="hover:bg-canvas/50"
                >
                  <td className="px-5 py-3.5 font-medium text-ink">
                    {formatShortDate(item.workDate)}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-ink">
                    {item.agentName}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge
                      status={item.windowClosed ? 'missing' : 'pending'}
                      label={item.windowClosed ? 'Closed' : 'Still open'}
                    />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {item.canMarkAbsent ? (
                      <button
                        type="button"
                        onClick={() => setAbsentTarget(item)}
                        className="rounded-lg bg-waste px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                      >
                        Mark absent (4 h waste)
                      </button>
                    ) : (
                      <span className="text-xs text-muted">
                        Agent can still submit
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Admin correction modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveCorrection}
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4 my-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Correct report — {editing.agent?.name}
                </h2>
                <p className="text-xs text-muted">
                  {formatShortDate(editing.workDate)}. If extra emails change,
                  status returns to pending review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ErrorBanner message={editError} />

            <SixCountFields
              values={editCounts}
              onChange={setEditCounts}
              disabled={savingEdit}
            />

            <div>
              <label className="block text-xs font-semibold text-ink">
                Reason for correction (required)
              </label>
              <textarea
                rows={2}
                required
                minLength={3}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Explain why counts are being updated..."
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
            </div>

            {editing.history?.length > 0 && (
              <div className="rounded-xl bg-canvas p-3 text-xs space-y-1">
                <p className="font-semibold text-ink">Edit history</p>
                {editing.history.map((h, i) => (
                  <p key={i} className="text-muted">
                    {h.editedByName} ({h.editedByRole}): sent {h.before.sent} →{' '}
                    {h.after.sent} — <em>{h.reason}</em>
                  </p>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit || editReason.trim().length < 3}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save correction'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(absentTarget)}
        title="Mark agent absent?"
        description={
          absentTarget
            ? `Creates a zero-sent report (4.00 h waste) for ${absentTarget.agentName} on ${formatShortDate(absentTarget.workDate)}.`
            : ''
        }
        confirmLabel="Mark absent"
        confirmVariant="danger"
        showNote
        noteLabel="Note (optional)"
        busy={markingAbsent}
        onCancel={() => setAbsentTarget(null)}
        onConfirm={handleConfirmAbsent}
      />
    </div>
  );
}
