import { useState } from 'react';
import { Link } from 'react-router-dom';
import useResource from '../hooks/useResource';
import { Pagination } from '../components/FormControls';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export default function MyBookings() {
  const [page, setPage] = useState(1);
  const { data, loading, error, retry } = useResource('/bookings/purchases?page=' + page);
  return <div className="mx-auto w-full max-w-4xl px-4 py-12 space-y-6">
    <h1 className="text-3xl font-extrabold">My Bookings</h1>
    {loading && <p role="status">Loading purchases…</p>}
    {error && <div role="alert">{error} <button className="btn-secondary" onClick={retry}>Retry</button></div>}
    {data && <>
      {!data.purchases.length && <p>{page === 1 ? 'No bookings yet.' : 'No more purchases.'} <Link to="/" className="underline">Explore tours</Link></p>}
      <ul className="space-y-3">{data.purchases.map(b => <li key={b._id} className="form-card">
        <h2 className="text-lg font-bold">{b.tour
          ? <Link className="text-emerald-800 underline" to={'/tour/' + (b.tour.slug || b.tour._id)}>{b.tour.name}</Link>
          : 'Unavailable tour'}</h2>
        <p>{b.createdAt ? new Date(b.createdAt).toLocaleDateString() : 'Purchase date unavailable'}</p>
        <p>{b.paid === true ? 'Paid' : b.paid === false ? 'Unpaid' : 'Payment status unavailable'}
          {' · '}{Number.isFinite(b.price) ? dollars.format(b.price) : 'Price unavailable'}</p>
      </li>)}</ul>
      <Pagination page={page} hasNext={data.hasNext} onPage={setPage} label="Purchase history pages" />
    </>}
  </div>;
}
