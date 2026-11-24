import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import useResource from '../hooks/useResource';
import useAction from '../hooks/useAction';
import Reviews from '../components/Reviews';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  TrendingUp,
  Users,
  Star,
  MapPin,
  Clock,
  CheckCircle,
  Loader2,
  CreditCard,
} from 'lucide-react';

const TourDetail = () => {
  const { id } = useParams();
  const { user, loading: checkingSession, unavailable, restore } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const { data, loading, error, retry } = useResource('/tours/' + encodeURIComponent(id) + '?page=' + page);
  const tour = data?.data;
  const checkout = useAction();
  function handleBooking() {
    if (unavailable) return restore();
    if (!user) return navigate('/login?redirect=' + encodeURIComponent('/tour/' + id));
    checkout.run(async signal => {
      const res = await api.post('/bookings/checkout-session/' + tour._id, {}, { signal });
      if (!res.data.session?.url) throw new Error('Checkout is unavailable. Please try again.');
      return res.data.session.url;
    }, '', url => window.location.assign(url));
  }

  if (loading && !tour) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <span role="status" className="sr-only">Loading tour…</span><Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
      </div>
    );
  }

  if (error || !tour) {
    return (
      <div className="flex-1 max-w-lg mx-auto py-24 px-4 text-center">
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Tour unavailable</h2>
        <p role="alert" className="text-slate-600 mb-6">{error || 'The requested tour does not exist.'}</p>
        <button className="btn-secondary mr-3" onClick={retry}>Retry</button>
        <Link
          to="/"
          className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-medium hover:bg-emerald-700"
        >
          Back to all tours
        </Link>
      </div>
    );
  }

  const nextDate = tour.startDates?.[0]
    ? new Date(tour.startDates[0]).toLocaleString('en-us', {
        month: 'long',
        year: 'numeric',
      })
    : 'Upcoming';

  return (
    <div className="flex-1 pb-24">
      {/* Hero Header */}
      <section className="relative h-[60vh] min-h-[420px] bg-slate-900 flex items-center justify-center overflow-hidden">
        <img
          src={`/img/tours/${tour.imageCover}`}
          alt={tour.name}
          className="absolute inset-0 w-full h-full object-cover opacity-40 scale-105"
          onError={(e) => {
            if (!e.target.src.endsWith('/tour-1-cover.jpg')) e.target.src = '/img/tours/tour-1-cover.jpg';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

        <div className="relative max-w-4xl mx-auto text-center px-4 space-y-4">
          <span className="px-3.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            {tour.difficulty} Expedition
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight drop-shadow-lg">
            {tour.name}
          </h1>
          <div className="flex items-center justify-center gap-6 text-sm text-slate-200">
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span>{tour.duration} days</span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>{tour.startLocation?.description}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Tour Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column: Quick Facts & Guides */}
            <div className="lg:col-span-5 bg-slate-50/80 p-8 sm:p-10 border-b lg:border-b-0 lg:border-r border-slate-200 space-y-10">
              {/* Quick Facts */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-6">
                  Quick Facts
                </h3>
                <div className="space-y-4 text-sm">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-700">Next date</span>
                    <span className="ml-auto text-slate-600">{nextDate}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <TrendingUp className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-700">Difficulty</span>
                    <span className="ml-auto text-slate-600 capitalize">{tour.difficulty}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-700">Participants</span>
                    <span className="ml-auto text-slate-600">{tour.maxGroupSize} people</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Star className="w-5 h-5 text-amber-500 fill-amber-500 shrink-0" />
                    <span className="font-semibold text-slate-700">Rating</span>
                    <span className="ml-auto text-slate-600">
                      {tour.ratingsAverage} / 5 ({tour.ratingsQuantity})
                    </span>
                  </div>
                </div>
              </div>

              {/* Tour Guides */}
              {tour.guides && tour.guides.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-6">
                    Your Tour Guides
                  </h3>
                  <div className="space-y-4">
                    {tour.guides.map((guide) => (
                      <div key={guide._id || guide.id} className="flex items-center gap-3">
                        <img
                          src={
                            guide.photo
                              ? `/img/users/${guide.photo}`
                              : '/img/users/default.jpg'
                          }
                          alt=""
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/20"
                        />
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
                            {guide.role === 'lead-guide' ? 'Lead Guide' : 'Tour Guide'}
                          </span>
                          <span className="text-sm font-semibold text-slate-800">{guide.name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: About Tour & Description */}
            <div className="lg:col-span-7 p-8 sm:p-12 space-y-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">
                  About {tour.name}
                </h2>
                <div className="prose prose-slate max-w-none text-slate-600 leading-relaxed space-y-4">
                  {tour.description ? (
                    tour.description
                      .split('\n')
                      .map((p, idx) => <p key={idx}>{p}</p>)
                  ) : (
                    <p>{tour.summary}</p>
                  )}
                </div>
              </div>

              {/* Highlights */}
              <div className="pt-6 border-t border-slate-100">
                <h4 className="text-sm font-bold text-slate-800 mb-3">Included in this tour:</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>Certified professional guides</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>Camping and safety equipment</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>All park permits and entry fees</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>Prepared meals on the trail</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tour Gallery */}
        {tour.images && tour.images.length > 0 && (
          <section className="mt-16">
            <h3 className="text-xl font-bold text-slate-900 mb-6">Tour Gallery</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {tour.images.map((img, index) => (
                <div key={index} className="h-64 rounded-2xl overflow-hidden shadow-md">
                  <img
                    src={`/img/tours/${img}`}
                    alt={`${tour.name} ${index + 1}`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        <Reviews key={user?._id || 'guest'} tour={tour} page={page} hasNext={data.hasNext} setPage={setPage} refresh={retry} />

        {/* Booking Card CTA */}
        <section className="mt-16 bg-gradient-to-r from-emerald-800 to-teal-900 rounded-3xl p-8 sm:p-12 text-white shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ready for your next journey?
            </h3>
            <p className="text-emerald-100 text-sm sm:text-base max-w-xl font-light">
              {tour.duration} days. 1 unforgettable experience. Checkout covers one explorer.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
            <div className="text-center md:text-right">
              <span className="text-3xl font-extrabold">${tour.price}</span>
              <span className="text-xs text-emerald-200 block">per explorer</span>
            </div>

            <button
              onClick={handleBooking}
              disabled={checkout.busy || checkingSession}
              className="w-full sm:w-auto px-8 py-3.5 bg-white text-emerald-950 font-bold rounded-xl shadow-lg hover:bg-emerald-50 transition-all flex items-center justify-center gap-2 hover:scale-105 active:scale-95 disabled:opacity-50"
            >
              {checkout.busy ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5 text-emerald-600" />
                  <span>{unavailable ? 'Retry session check' : user ? 'Book Tour Now' : 'Log In to Book'}</span>
                </>
              )}
            </button>
          </div>
        </section>
        {checkout.error && <p role="alert" className="text-rose-800 mt-4">{checkout.error}</p>}
      </div>
    </div>
  );
};

export default TourDetail;
