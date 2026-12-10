'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useI18n } from '../../i18n/I18nProvider';
import { stripLocale } from '../../i18n/config';

// Floating «مشاوره سریع» button pinned to a bottom corner on every public page.
// It disappears on the consultation page itself, where it would only link to itself.
export const QuickConsultationButton: React.FC = () => {
  const { t: { layout }, path } = useI18n();
  const currentPath = stripLocale(usePathname());

  if (currentPath === '/consultation') return null;

  const label = layout.quickConsultation;

  return (
    <Link
      href={path('/consultation')}
      aria-label={label}
      className="group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] end-4 sm:end-6 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-deep-fill via-gold-fill to-gold-deep-fill px-4 py-3 sm:px-5 text-sm font-bold text-on-accent shadow-xl shadow-gold-deep-fill/30 ring-1 ring-white/20 transition-all hover:scale-[1.04] hover:shadow-gold-deep-fill/50 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-line"
    >
      <MessageCircle aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-hover:-rotate-6" />
      <span className="whitespace-nowrap">{label}</span>
    </Link>
  );
};
