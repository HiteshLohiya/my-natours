import React, { useEffect, useState, useMemo } from 'react';
import api from '../services/api';
import TourCard from '../components/TourCard';
import { Search, SlidersHorizontal, Loader2, Sparkles } from 'lucide-react';

const Home = () => {
  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [difficulty, setDifficulty] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  useEffect(() => {
    const fetchTours = async () => {
      try {
        setLoading(true);
        const res = await api.get('/tours');
        const data = res.data?.data?.data || res.data?.data?.tours || [];
        setTours(data);
      } catch (err) {
        console.error('Failed to fetch tours:', err);
        setError('Could not load tours. Please ensure the backend server is running.');
      } finally {
        setLoading(false);
      }
    };

    fetchTours();
  }, []);

  // Filtered & Sorted Tours
  const filteredTours = useMemo(() => {
    return tours
      .filter((tour) => {
        const matchesSearch =
          tour.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          tour.startLocation?.description?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesDifficulty = difficulty === 'all' || tour.difficulty === difficulty;
        return matchesSearch && matchesDifficulty;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.price - b.price;
        if (sortBy === 'price-desc') return b.price - a.price;
        if (sortBy === 'rating-desc') return b.ratingsAverage - a.ratingsAverage;
        if (sortBy === 'duration-asc') return a.duration - b.duration;
        return 0;
      });
  }, [tours, searchTerm, difficulty, sortBy]);

  return (
    <div className="flex-1 pb-20">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-slate-900 py-20 px-4 sm:px-6 lg:px-8 text-white">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="relative max-w-4xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Discover Extraordinary Expeditions</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight">
            Where Nature Meets <span className="text-emerald-400">Pure Adventure</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto font-light">
            Book certified guided hiking, sea kayaking, and mountain tours across the globe. Built with high-performance MERN architecture.
          </p>

          {/* Search & Filter Bar */}
          <div className="pt-6 max-w-2xl mx-auto">
            <div className="bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/20 shadow-2xl flex flex-col sm:flex-row gap-2">
              <div className="flex-1 relative flex items-center">
                <Search className="w-5 h-5 text-slate-300 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search by tour name or location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/10 rounded-xl text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>

              <div className="flex gap-2">
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="bg-slate-800 text-white text-xs rounded-xl px-3 py-2.5 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="all">All Difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="difficult">Difficult</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-slate-800 text-white text-xs rounded-xl px-3 py-2.5 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="default">Sort by: Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating-desc">Highest Rated</option>
                  <option value="duration-asc">Duration</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Tour Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Available Tours</h2>
            <p className="text-sm text-slate-500">
              Showing {filteredTours.length} {filteredTours.length === 1 ? 'tour' : 'tours'}
            </p>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-2xl h-96 animate-pulse border border-slate-200">
                <div className="h-56 bg-slate-200 rounded-t-2xl" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center text-rose-700 max-w-md mx-auto my-12">
            <p className="font-semibold">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredTours.length === 0 && (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8">
            <SlidersHorizontal className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">No tours found</h3>
            <p className="text-sm text-slate-500 mt-1">Try adjusting your search terms or difficulty filter.</p>
          </div>
        )}

        {/* Tours Grid */}
        {!loading && !error && filteredTours.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredTours.map((tour) => (
              <TourCard key={tour._id || tour.id} tour={tour} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Home;
