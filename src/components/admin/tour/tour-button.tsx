'use client';

import React, { useState } from 'react';
import { Compass, Loader2 } from 'lucide-react';
import { runTour } from './engine';
import { TOURS, type TourId } from './tours';
import 'driver.js/dist/driver.css';

/** The "مشاهده راهنما" button. A tour never starts on its own — only from this click. */
export const TourButton: React.FC<{ tour: TourId }> = ({ tour }) => {
  const [loading, setLoading] = useState(false);

  const start = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await runTour(TOURS[tour]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      data-tour="tour-button"
      aria-label="مشاهده راهنمای این صفحه"
      onClick={start}
      disabled={loading}
      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-all duration-150 hover:brightness-[1.08] active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F62E6] disabled:opacity-70"
      style={{ background: 'linear-gradient(135deg, #5B8DF6, #2F62E6)', color: '#FFFFFF', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.28), 0 8px 20px -10px rgba(47,98,230,.85)' }}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Compass className="h-4 w-4" aria-hidden="true" />}
      مشاهده راهنما
    </button>
  );
};
