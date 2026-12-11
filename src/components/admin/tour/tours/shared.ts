import type { TourStep } from '../engine';

/** The closing step every tour ends with, back on the guide button itself. */
export const outro: TourStep = {
  target: 'tour-button',
  side: 'bottom',
  align: 'end',
  title: 'راهنما تمام شد',
  body: '<p>هر وقت خواستید، دوباره از همین دکمه می‌توانید راهنمای این صفحه را ببینید.</p>',
};
