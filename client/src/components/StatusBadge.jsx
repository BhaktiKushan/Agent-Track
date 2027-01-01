const BADGE_STYLES = {
  received: 'bg-teal-50 text-productive border-teal-200/60',
  approved: 'bg-teal-50 text-productive border-teal-200/60',
  active: 'bg-teal-50 text-productive border-teal-200/60',
  pending: 'bg-pending-soft text-pending border-amber-200/80',
  extra_pending: 'bg-pending-soft text-pending border-amber-200/80',
  submitted: 'bg-pending-soft text-pending border-amber-200/80',
  requested: 'bg-blue-50 text-brand border-blue-200/70',
  missing: 'bg-waste-soft/75 text-waste border-red-200/70',
  rejected: 'bg-waste-soft/75 text-waste border-red-200/70',
  absent: 'bg-waste-soft/75 text-waste border-red-200/70',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  weekly_off: 'bg-slate-100 text-slate-600 border-slate-200',
  not_started: 'bg-slate-100 text-slate-500 border-slate-200',
  none: 'bg-slate-100 text-slate-500 border-slate-200',
};

const BADGE_LABELS = {
  received: 'Received',
  approved: 'Approved',
  active: 'Active',
  pending: 'Pending',
  extra_pending: 'Extra pending',
  submitted: 'Submitted',
  requested: 'Requested',
  missing: 'Missing',
  rejected: 'Rejected',
  absent: 'Absent',
  inactive: 'Inactive',
  cancelled: 'Cancelled',
  weekly_off: 'Weekly off',
  not_started: 'Starts later',
  none: 'None',
};

export default function StatusBadge({ status, label }) {
  const key = status || 'none';
  const style = BADGE_STYLES[key] || BADGE_STYLES.none;
  const text = label || BADGE_LABELS[key] || key;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {text}
    </span>
  );
}
