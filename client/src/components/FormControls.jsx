export function Field({ label, ...props }) {
  return <label className="block text-sm font-semibold text-slate-700">{label}
    <input {...props} className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 font-normal" />
  </label>;
}

export function Notice({ action }) {
  return <>{action.error && <p role="alert" className="text-rose-800">{action.error}</p>}
    {action.success && <p role="status" className="text-emerald-800">{action.success}</p>}</>;
}

export function Submit({ busy, children }) {
  return <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Saving…' : children}</button>;
}

export function Pagination({ page, hasNext, onPage, label }) {
  if (page === 1 && !hasNext) return null;
  return <nav aria-label={label} className="flex justify-center items-center gap-4 mt-6">
    <button className="btn-secondary" disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</button>
    <span aria-live="polite">Page {page}</span>
    <button className="btn-secondary" disabled={!hasNext} onClick={() => onPage(page + 1)}>Next</button>
  </nav>;
}
