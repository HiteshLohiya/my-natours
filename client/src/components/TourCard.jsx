import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, Flag, User, Star } from 'lucide-react';

const difficultyColors = {
  easy: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  difficult: 'bg-rose-100 text-rose-800 border-rose-200',
};

const TourCard = ({ tour }) => {
  const formattedDate = tour.startDates?.[0]
    ? new Date(tour.startDates[0]).toLocaleString('en-us', {
        month: 'long',
        year: 'numeric',
      })
    : 'Upcoming';

  return (
    <div className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-200/80 flex flex-col">
      {/* Tour Cover Image Header */}
      <div className="relative h-56 w-full overflow-hidden bg-slate-100">
        <img
          src={`/img/tours/${tour.imageCover}`}
          alt={tour.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={(e) => {
            if (!e.target.src.endsWith('/tour-1-cover.jpg')) e.target.src = '/img/tours/tour-1-cover.jpg';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
        
        {/* Difficulty Pill */}
        <span
          className={`absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border shadow-sm ${
            difficultyColors[tour.difficulty] || 'bg-slate-100 text-slate-700'
          }`}
        >
          {tour.difficulty}
        </span>

        {/* Tour Title Overlay */}
        <div className="absolute bottom-4 left-4 right-4">
          <h3 className="text-xl font-bold text-white tracking-tight leading-snug drop-shadow-md">
            {tour.name}
          </h3>
        </div>
      </div>

      {/* Tour Body Details */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-xs uppercase font-semibold text-emerald-700 tracking-wider mb-1">
            {tour.difficulty} {tour.duration}-day tour
          </p>
          <p className="text-sm text-slate-600 line-clamp-2 italic mb-4">
            {tour.summary}
          </p>

          <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 text-xs text-slate-600 mb-5">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{tour.startLocation?.description || 'Scenic Nature'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{formattedDate}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{tour.locations?.length || 0} stops</span>
            </div>
            <div className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{tour.maxGroupSize} people</span>
            </div>
          </div>
        </div>

        {/* Tour Footer / Price & Action */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-auto">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-lg font-bold text-slate-900">${tour.price}</span>
              <span className="text-xs text-slate-500">/ person</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-slate-600 mt-0.5">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span className="font-semibold text-slate-800">{tour.ratingsAverage}</span>
              <span className="text-slate-600">({tour.ratingsQuantity})</span>
            </div>
          </div>

          <Link aria-label={'Details for ' + tour.name}
            to={`/tour/${tour.slug || tour._id}`}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-emerald-600 rounded-xl transition-colors shadow-sm"
          >
            Details
          </Link>
        </div>
      </div>
    </div>
  );
};

export default TourCard;
