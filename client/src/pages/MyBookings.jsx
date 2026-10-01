import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import TourCard from '../components/TourCard';
import { BookmarkCheck, Loader2, Compass } from 'lucide-react';

const MyBookings = () => {
  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchMyBookings = async () => {
      try {
        setLoading(true);
        const res = await api.get('/bookings/my-tours');
        const data = res.data?.data?.data || [];
        setTours(data);
      } catch (err) {
        console.error('Error fetching bookings:', err);
        setError('Could not load your booked tours.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyBookings();
  }, []);

  return (
    <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
          <BookmarkCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Bookings</h1>
          <p className="text-sm text-slate-500">Your reserved tours and upcoming expeditions</p>
        </div>
      </div>

      {loading && (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        </div>
      )}

      {error && !loading && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm">
          {error}
        </div>
      )}

      {!loading && !error && tours.length === 0 && (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-md mx-auto my-8 space-y-4">
          <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
            <Compass className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-800">No bookings yet</h3>
          <p className="text-sm text-slate-500">
            You haven't booked any tours yet. Explore our world-class expeditions and reserve your spot!
          </p>
          <Link
            to="/"
            className="inline-block px-6 py-2.5 bg-emerald-600 text-white font-semibold rounded-xl text-sm hover:bg-emerald-700 transition-colors shadow-md shadow-emerald-600/20"
          >
            Explore Tours
          </Link>
        </div>
      )}

      {!loading && !error && tours.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {tours.map((tour) => (
            <TourCard key={tour._id || tour.id} tour={tour} />
          ))}
        </div>
      )}
    </div>
  );
};

export default MyBookings;
