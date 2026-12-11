import React from 'react';
import { TourButton } from '../tour/tour-button';
import type { TourId } from '../tour/tours';

export const PageHeader: React.FC<{ title: string; description?: React.ReactNode; actions?: React.ReactNode; tour?: TourId }> = ({ title, description, actions, tour }) => (
  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 data-tour="page-title" className="text-xl sm:text-2xl font-black text-[#0E1B30]">{title}</h1>
      {description && <p className="mt-1 text-sm text-[#5D6B82]">{description}</p>}
    </div>
    {(actions || tour) && (
      <div className="flex flex-wrap items-center gap-2">
        {tour && <TourButton tour={tour} />}
        {actions}
      </div>
    )}
  </div>
);
