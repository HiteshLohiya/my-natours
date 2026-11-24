import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import useResource from '../hooks/useResource';
import useAction from '../hooks/useAction';
import { Notice, Submit, Pagination } from './FormControls';

export default function Reviews({ tour, page, hasNext, setPage, refresh }) {
  const { user, loading, unavailable, restore } = useAuth();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const action = useAction();
  const editor = useRef(null);
  useEffect(() => { if (editing) editor.current?.focus(); }, [editing]);
  const base = '/tours/' + tour._id + '/reviews';
  const visible = tour.reviews || [];
  const ownOnPage = visible.find(r => user && r.user?._id === user._id);
  const verified = !loading && !unavailable;
  const own = useResource(verified && user?.role === 'user' && !ownOnPage ? base + '?user=' + user._id + '&limit=1' : null);
  const otherPage = own.data?.data?.[0];
  const rows = otherPage && !ownOnPage ? [otherPage, ...visible] : visible;
  const canCreate = verified && user?.role === 'user' && !ownOnPage && !otherPage && !own.loading && !own.error;
  function finish() {
    setEditing(null);
    setDeleting(null);
    own.retry();
    refresh();
  }
  function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const review = form.get('review').trim();
    const data = { review, rating: Number(form.get('rating')) };
    const create = editing === 'new';
    action.run(signal => {
      if (!review) throw new Error('Enter your review.');
      return create ? api.post(base, data, { signal }) : api.patch(base + '/' + editing, data, { signal });
    }, create ? 'Review published.' : 'Review updated.', finish);
  }
  const selected = rows.find(r => r._id === editing);
  return <section aria-labelledby="reviews-title" className="mt-16 space-y-4">
    <h2 id="reviews-title" className="text-xl font-bold">Customer reviews</h2>
    {loading || own.loading ? <p role="status">Checking your reviews…</p> : unavailable || own.error ?
      <p role="alert">Could not check your review permissions. <button className="underline" onClick={unavailable ? restore : own.retry}>Retry</button></p> :
      !user && <Link className="text-emerald-800 underline" to={'/login?redirect=/tour/' + tour.slug}>Log in to write a review</Link>}
    {canCreate && !editing && <button className="btn-primary" onClick={() => setEditing('new')}>Write a review</button>}
    {editing && <form key={editing} className="form-card" onSubmit={save}>
      <h3 className="font-bold">{editing === 'new' ? 'Write a review' : 'Edit review'}</h3>
      <label htmlFor="review-rating" className="block">Rating</label>
      <select id="review-rating" name="rating" defaultValue={selected?.rating || 5} className="btn-secondary">
        {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} / 5</option>)}</select>
      <label htmlFor="review-text" className="block">Review text</label>
      <textarea id="review-text" ref={editor} name="review" required defaultValue={selected?.review || ''}
        className="block w-full border border-slate-300 rounded-xl p-3" />
      <div className="flex gap-3"><Submit busy={action.busy}>Save review</Submit>
        <button type="button" className="btn-secondary" disabled={action.busy} onClick={() => setEditing(null)}>Cancel</button></div>
    </form>}
    <Notice action={action} />
    {!rows.length && <p>No reviews on this page.</p>}
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">{rows.map(r => <li key={r._id} className="form-card break-words">
      <p className="text-slate-700">{r.review}</p>
      <div className="flex items-center gap-2 text-sm"><img className="w-8 h-8 rounded-full" alt="" src={'/img/users/' + (r.user?.photo || 'default.jpg')} />
        <span>{r.user?.name || 'Former explorer'}</span><span className="ml-auto">{r.rating} / 5</span></div>
      {verified && (user?.role === 'admin' || (user?.role === 'user' && r.user?._id === user._id)) &&
        <div className="flex flex-wrap gap-2">
          {deleting === r._id ? <>
            <p className="w-full">Delete this review?</p>
            <button disabled={action.busy} className="btn-secondary" onClick={() => action.run(signal =>
              api.delete(base + '/' + r._id, { signal }), 'Review deleted.', finish)}>Confirm delete</button>
            <button className="btn-secondary" disabled={action.busy} onClick={() => setDeleting(null)}>Keep review</button>
          </> : <>
            <button className="btn-secondary" disabled={action.busy} onClick={() => { setDeleting(null); setEditing(r._id); }}>Edit review</button>
            <button className="btn-secondary" disabled={action.busy} onClick={() => { setEditing(null); setDeleting(r._id); }}>Delete review</button>
          </>}
        </div>}
    </li>)}</ul>
    <Pagination page={page} hasNext={hasNext} onPage={n => { setEditing(null); setDeleting(null); setPage(n); }} label="Review pages" />
  </section>;
}
