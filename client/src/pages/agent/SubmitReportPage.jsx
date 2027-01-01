import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiFetch } from '../../lib/api.js';
import {
  addDaysStr,
  formatHours,
  getDayOfWeek,
  getTodayLocal,
  previewDailyMetrics,
} from '../../lib/format.js';
import { ErrorBanner, LoadingState } from '../../components/FeedbackStates.jsx';
import { ShiftPreviewDark } from '../../components/ShiftBars.jsx';
import SixCountFields from '../../components/SixCountFields.jsx';

const EMPTY_COUNTS = {
  sent: 0,
  closedNotSent: 0,
  drafted: 0,
  approved: 0,
  approvedNotSent: 0,
  notApproved: 0,
};

export default function SubmitReportPage() {
  const { user, timezone } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const today = getTodayLocal(timezone);
  const yesterday = addDaysStr(today, -1);
  const initialDate =
    searchParams.get('date') === yesterday ? yesterday : today;

  const [workDate, setWorkDate] = useState(initialDate);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [existingReport, setExistingReport] = useState(null);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    const loadForDate = async () => {
      setLoadingExisting(true);
      setError('');
      setSuccess('');
      try {
        const res = await apiFetch(`/api/reports/mine?date=${workDate}`);
        if (!active) return;
        const found = res.reports?.[0] || null;
        setExistingReport(found);
        if (found) {
          setCounts({
            sent: found.sent,
            closedNotSent: found.closedNotSent,
            drafted: found.drafted,
            approved: found.approved,
            approvedNotSent: found.approvedNotSent,
            notApproved: found.notApproved,
          });
        } else {
          setCounts(EMPTY_COUNTS);
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load existing report');
      } finally {
        if (active) setLoadingExisting(false);
      }
    };
    loadForDate();
    return () => {
      active = false;
    };
  }, [workDate]);

  const isOffDay = getDayOfWeek(workDate) === user?.weeklyOffDay;
  const isLocked =
    existingReport &&
    (existingReport.source === 'absent' ||
      existingReport.extraStatus === 'approved' ||
      existingReport.extraStatus === 'rejected');
  const beforeJoinDate = Boolean(user?.joinDate && workDate < user.joinDate);

  const preview = previewDailyMetrics(counts.sent, isOffDay);

  let headline = 'Target met';
  if (isOffDay) {
    headline =
      preview.extraEmails > 0
        ? `${preview.extraEmails} extra ${preview.extraEmails === 1 ? 'email' : 'emails'}`
        : 'Weekly off day';
  } else if (preview.shortfallEmails > 0) {
    headline = `${preview.shortfallEmails} ${preview.shortfallEmails === 1 ? 'email' : 'emails'} short`;
  } else if (preview.extraEmails > 0) {
    headline = `${preview.extraEmails} extra ${preview.extraEmails === 1 ? 'email' : 'emails'}`;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    const payload = {
      workDate,
      closedNotSent: Number(counts.closedNotSent) || 0,
      drafted: Number(counts.drafted) || 0,
      approved: Number(counts.approved) || 0,
      sent: Number(counts.sent) || 0,
      approvedNotSent: Number(counts.approvedNotSent) || 0,
      notApproved: Number(counts.notApproved) || 0,
    };

    try {
      if (existingReport) {
        const res = await apiFetch(`/api/reports/${existingReport.id}`, {
          method: 'PATCH',
          body: {
            closedNotSent: payload.closedNotSent,
            drafted: payload.drafted,
            approved: payload.approved,
            sent: payload.sent,
            approvedNotSent: payload.approvedNotSent,
            notApproved: payload.notApproved,
          },
        });
        setExistingReport(res.report);
        setSuccess('Report updated.');
      } else {
        const res = await apiFetch('/api/reports', {
          method: 'POST',
          body: payload,
        });
        setExistingReport(res.report);
        setSuccess('Daily report submitted.');
      }
      setTimeout(() => navigate('/agent'), 600);
    } catch (err) {
      setError(err.message || 'Failed to save report');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">
          Daily report
        </h1>
        <p className="mt-1 text-sm text-muted">
          Only sent emails count towards your hours.
          {isOffDay && ' This date is your weekly off day (target 0).'}
        </p>
      </div>

      <ErrorBanner message={error} />

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-productive">
          <CheckCircle2 className="h-4 w-4" />
          <span>{success}</span>
        </div>
      )}

      {beforeJoinDate && (
        <div className="rounded-xl border border-amber-200 bg-pending-soft px-4 py-3 text-sm text-pending">
          You cannot submit a report before your join date ({user.joinDate}).
        </div>
      )}

      {isLocked && (
        <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-700">
          {existingReport.source === 'absent'
            ? 'This date is marked absent and can only be modified by an admin.'
            : `This report cannot be edited because extra productivity is already ${existingReport.extraStatus}.`}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5"
        >
          <div>
            <label
              htmlFor="work-date"
              className="block text-sm font-semibold text-ink"
            >
              Work date
            </label>
            <input
              id="work-date"
              type="date"
              min={yesterday}
              max={today}
              value={workDate}
              onChange={(e) => {
                const v = e.target.value;
                if (v === today || v === yesterday) setWorkDate(v);
              }}
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
            <p className="mt-1 text-xs text-muted">
              Allowed dates: yesterday ({yesterday}) or today ({today}) in{' '}
              {timezone}.
            </p>
          </div>

          {loadingExisting ? (
            <LoadingState label="Checking date..." />
          ) : (
            <>
              <SixCountFields
                values={counts}
                onChange={setCounts}
                disabled={saving || isLocked || beforeJoinDate}
              />

              <button
                type="submit"
                disabled={saving || isLocked || beforeJoinDate}
                className="w-full rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : existingReport
                    ? 'Update report'
                    : 'Submit report'}
              </button>
            </>
          )}
        </form>

        {/* Live dark preview */}
        <aside className="lg:col-span-6 rounded-2xl bg-navy p-7 text-white shadow-md lg:sticky lg:top-8">
          <p className="text-sm font-medium text-slate-300">
            Your shift, as you type
          </p>
          <p className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
            {headline}
          </p>

          <div className="mt-7">
            <ShiftPreviewDark sent={preview.sent} isOffDay={isOffDay} />
          </div>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
            <div>
              <p className="text-xl font-bold text-productive-bright tabular-nums">
                {formatHours(preview.productiveHours)}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">Productive</p>
            </div>
            <div>
              <p className="text-xl font-bold text-red-300 tabular-nums">
                {formatHours(preview.wasteHours)}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">Waste</p>
            </div>
            <div>
              <p className="text-xl font-bold text-extra-bright tabular-nums">
                {formatHours(preview.extraHours)}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                Extra, needs approval
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
