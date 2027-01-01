import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Plus, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  DAY_NAMES,
  SHORT_DAY_NAMES,
  formatHours,
  formatShortDate,
  getTodayLocal,
} from '../../lib/format.js';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../../components/FeedbackStates.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminAgentsPage() {
  const { timezone } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const today = getTodayLocal(timezone);

  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [newForm, setNewForm] = useState({
    name: '',
    email: '',
    password: '',
    weeklyOffDay: 0,
    joinDate: today,
  });

  const [editForm, setEditForm] = useState({
    name: '',
    status: 'active',
    weeklyOffDay: 0,
    joinDate: today,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/agents');
      setAgents(res.agents || []);
    } catch (err) {
      setError(err.message || 'Failed to load agents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const closeCreate = () => {
    setCreateOpen(false);
    setFormError('');
    if (searchParams.get('new')) {
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const openEdit = (agent, forceStatus) => {
    setEditing(agent);
    setEditForm({
      name: agent.name,
      status: forceStatus || agent.status,
      weeklyOffDay: agent.weeklyOffDay ?? 0,
      joinDate: agent.joinDate || today,
    });
    setFormError('');
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await apiFetch('/api/agents', {
        method: 'POST',
        body: {
          ...newForm,
          weeklyOffDay: Number(newForm.weeklyOffDay),
        },
      });
      setNewForm({ name: '', email: '', password: '', weeklyOffDay: 0, joinDate: today });
      closeCreate();
      await load();
    } catch (err) {
      setFormError(err.message || 'Could not create agent');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFormError('');
    try {
      await apiFetch(`/api/agents/${editing.id}`, {
        method: 'PATCH',
        body: {
          name: editForm.name,
          status: editForm.status,
          weeklyOffDay: Number(editForm.weeklyOffDay),
          joinDate: editForm.joinDate,
        },
      });
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(err.message || 'Could not update agent');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (agent, nextStatus) => {
    setError('');
    try {
      await apiFetch(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update status');
    }
  };

  const activeAgents = agents.filter((a) => a.status === 'active');
  const coverageOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Agents</h1>
          <p className="mt-1 text-sm text-muted">
            Activate pending registrations, manage weekly off days, and monitor
            7-day coverage.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add agent
        </button>
      </div>

      {/* 7-day coverage summary */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
        <p className="text-xs font-semibold text-muted mb-3">
          7-day staffing coverage (active agents scheduled per day)
        </p>
        <div className="grid grid-cols-7 gap-2">
          {coverageOrder.map((dow) => {
            const working = activeAgents.filter((a) => a.weeklyOffDay !== dow);
            const off = activeAgents.filter((a) => a.weeklyOffDay === dow);
            return (
              <div
                key={dow}
                className="rounded-xl border border-border bg-canvas/60 px-2 py-2.5 text-center"
              >
                <p className="text-[11px] font-semibold text-muted">
                  {SHORT_DAY_NAMES[dow]}
                </p>
                <p className="mt-0.5 text-lg font-bold text-ink tabular-nums">
                  {working.length}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-muted" title={off.map((a) => a.name).join(', ')}>
                  {off.length > 0 ? `Off: ${off.map((a) => a.name).join(', ')}` : 'Full'}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading agents..." />
      ) : agents.length === 0 ? (
        <EmptyState
          title="No agents yet"
          description="Create an agent account or wait for an agent to self-register."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-border text-xs font-semibold text-muted">
              <tr>
                <th className="px-5 py-3.5">Agent</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Weekly off</th>
                <th className="px-4 py-3.5">Join date</th>
                <th className="px-4 py-3.5">Outstanding</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {agents.map((agent) => (
                <tr key={agent.id} className="hover:bg-canvas/50">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-ink">{agent.name}</p>
                    <p className="text-xs text-muted">{agent.email}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={agent.status} />
                  </td>
                  <td className="px-4 py-3.5 text-ink">
                    {agent.weeklyOffDay !== null &&
                    agent.weeklyOffDay !== undefined
                      ? DAY_NAMES[agent.weeklyOffDay]
                      : 'Not set'}
                  </td>
                  <td className="px-4 py-3.5 text-ink">
                    {agent.joinDate ? formatShortDate(agent.joinDate) : 'Not set'}
                  </td>
                  <td className="px-4 py-3.5 text-ink tabular-nums">
                    {formatHours(agent.balance?.outstandingHours || 0)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {agent.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => openEdit(agent, 'active')}
                          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover cursor-pointer"
                        >
                          Activate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(agent)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas cursor-pointer"
                      >
                        Edit
                      </button>
                      {agent.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(agent, 'inactive')}
                          className="rounded-lg border border-waste/25 px-3 py-1.5 text-xs font-semibold text-waste hover:bg-waste-soft/50 cursor-pointer"
                        >
                          Deactivate
                        </button>
                      )}
                      {agent.status === 'inactive' && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(agent, 'active')}
                          className="rounded-lg border border-teal-200 px-3 py-1.5 text-xs font-semibold text-productive hover:bg-teal-50 cursor-pointer"
                        >
                          Reactivate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create agent modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Add agent</h2>
              <button
                type="button"
                onClick={closeCreate}
                className="rounded-lg p-1 text-muted hover:bg-canvas cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ErrorBanner message={formError} />
            <div>
              <label className="block text-xs font-semibold text-ink">
                Full name
              </label>
              <input
                required
                minLength={2}
                value={newForm.name}
                onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Email</label>
              <input
                type="email"
                required
                value={newForm.email}
                onChange={(e) => setNewForm({ ...newForm, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">
                Temporary password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newForm.password}
                onChange={(e) =>
                  setNewForm({ ...newForm, password: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Weekly off day
                </label>
                <select
                  value={newForm.weeklyOffDay}
                  onChange={(e) =>
                    setNewForm({ ...newForm, weeklyOffDay: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
                >
                  {DAY_NAMES.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Join date
                </label>
                <input
                  type="date"
                  required
                  value={newForm.joinDate}
                  onChange={(e) =>
                    setNewForm({ ...newForm, joinDate: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeCreate}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Creating...' : 'Create agent'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit / Activate agent modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleUpdate}
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">
                {editing.status === 'pending'
                  ? `Activate ${editing.name}`
                  : `Edit ${editing.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ErrorBanner message={formError} />

            <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">
              Note: changing an agent&apos;s weekly off day recalculates payroll
              for past months as well.
            </p>

            <div>
              <label className="block text-xs font-semibold text-ink">Name</label>
              <input
                required
                minLength={2}
                value={editForm.name}
                onChange={(e) =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Status
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({ ...editForm, status: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Weekly off day
                </label>
                <select
                  value={editForm.weeklyOffDay}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      weeklyOffDay: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
                >
                  {DAY_NAMES.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Join date
              </label>
              <input
                type="date"
                required
                value={editForm.joinDate}
                onChange={(e) =>
                  setEditForm({ ...editForm, joinDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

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
                disabled={saving}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
