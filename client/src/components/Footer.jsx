import React from 'react';
import { Compass, Heart } from 'lucide-react';

const year = new Date().getFullYear();
const Footer = () => {
  return (
    <footer className="mt-auto bg-slate-900 text-slate-400 py-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
            <Compass className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold text-white tracking-tight">NATOURS</span>
          <span className="text-xs text-emerald-400 font-medium px-2 py-0.5 bg-emerald-950/60 rounded border border-emerald-800/50">
            MERN Stack
          </span>
        </div>

        <p className="text-xs text-slate-300 flex items-center gap-1">
          Engineered with <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" /> using React, Node.js, Express & MongoDB.
        </p>

        <p className="text-xs text-slate-300">
          © {year} Natours. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
