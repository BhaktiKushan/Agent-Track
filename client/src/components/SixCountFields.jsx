export default function SixCountFields({ values, onChange, disabled = false }) {
  const handle = (field) => (e) => {
    const raw = e.target.value;
    if (raw === '') {
      onChange({ ...values, [field]: '' });
      return;
    }
    const num = Math.max(0, Math.min(1000, Math.trunc(Number(raw))));
    onChange({ ...values, [field]: Number.isNaN(num) ? '' : num });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-semibold text-ink">Sent</label>
        <input
          type="number"
          min={0}
          max={1000}
          step={1}
          required
          disabled={disabled}
          value={values.sent}
          onChange={handle('sent')}
          className="mt-1.5 w-full rounded-xl border-2 border-brand bg-surface px-4 py-3 text-3xl font-bold text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-muted">
            Closed (not sent)
          </label>
          <input
            type="number"
            min={0}
            max={1000}
            step={1}
            required
            disabled={disabled}
            value={values.closedNotSent}
            onChange={handle('closedNotSent')}
            className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-ink tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">Drafted</label>
          <input
            type="number"
            min={0}
            max={1000}
            step={1}
            required
            disabled={disabled}
            value={values.drafted}
            onChange={handle('drafted')}
            className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-ink tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">Approved</label>
          <input
            type="number"
            min={0}
            max={1000}
            step={1}
            required
            disabled={disabled}
            value={values.approved}
            onChange={handle('approved')}
            className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-ink tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">
            Approved, don&apos;t send
          </label>
          <input
            type="number"
            min={0}
            max={1000}
            step={1}
            required
            disabled={disabled}
            value={values.approvedNotSent}
            onChange={handle('approvedNotSent')}
            className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-ink tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted">
            Not approved
          </label>
          <input
            type="number"
            min={0}
            max={1000}
            step={1}
            required
            disabled={disabled}
            value={values.notApproved}
            onChange={handle('notApproved')}
            className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-ink tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
      </div>
    </div>
  );
}
