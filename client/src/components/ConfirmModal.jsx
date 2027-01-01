import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmVariant = 'primary',
  showNote = false,
  noteLabel = 'Note (optional)',
  notePlaceholder = 'Add a short note...',
  noteRequired = false,
  busy = false,
  onCancel,
  onConfirm,
}) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) setNote('');
  }, [open]);

  if (!open) return null;

  const confirmClasses =
    confirmVariant === 'danger'
      ? 'bg-waste hover:bg-red-800 text-white'
      : 'bg-brand hover:bg-brand-hover text-white';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (noteRequired && note.trim().length < 3) return;
    onConfirm(note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-lg font-bold text-ink">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-muted hover:bg-canvas hover:text-ink cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {description && (
          <p className="mt-2 text-sm text-muted leading-relaxed">{description}</p>
        )}

        {showNote && (
          <div className="mt-4">
            <label className="block text-xs font-semibold text-ink">
              {noteLabel}
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={notePlaceholder}
              required={noteRequired}
              className="mt-1.5 w-full rounded-xl border border-border px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || (noteRequired && note.trim().length < 3)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 cursor-pointer ${confirmClasses}`}
          >
            {busy ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
