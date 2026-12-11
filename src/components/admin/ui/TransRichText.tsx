'use client';

import React from 'react';
import { Copy } from 'lucide-react';
import { LOCALE_INFO, SOURCE_LOCALE } from '../../../i18n/config';
import { Button } from './Button';
import { RichTextEditor } from './RichTextEditor';
import { TranslatedInput, useEditingLocale } from './translations';

/**
 * A rich text body in the language picked in the form's language switcher (articles, service pages).
 * A translation can start from a copy of the Persian text.
 */
export const TransRichText: React.FC<{
  label: string;
  value: TranslatedInput;
  onChange: (value: TranslatedInput) => void;
  error?: string;
  hint?: React.ReactNode;
  // Where uploaded pictures go under storage/uploads
  folder: string;
  placeholder: string;
  // What the translations are of, for their placeholder: "متن مقاله"
  subject: string;
  tour?: string;
}> = ({ label, value, onChange, error, hint, folder, placeholder, subject, tour }) => {
  const { locale } = useEditingLocale();
  const source = value[SOURCE_LOCALE];
  const canCopy = locale !== SOURCE_LOCALE && !value[locale].trim() && source.trim();
  return (
    <div data-tour={tour}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#0E1B30]">
          {label}
          <span dir="ltr" className="rounded bg-[#E7EEFA] px-1.5 py-px text-[10px] font-black text-[#073C8C]">
            {LOCALE_INFO[locale].short}
          </span>
        </span>
        {canCopy && (
          <Button variant="secondary" size="sm" icon={Copy} onClick={() => onChange({ ...value, [locale]: source })}>
            شروع ترجمه از روی متن فارسی
          </Button>
        )}
      </div>
      {/* A fresh editor per language, so undo history and direction belong to that language */}
      <RichTextEditor
        key={locale}
        value={value[locale]}
        onChange={(html) => onChange({ ...value, [locale]: html })}
        dir={LOCALE_INFO[locale].dir}
        lang={locale}
        folder={folder}
        label={subject}
        invalid={Boolean(error)}
        placeholder={locale === SOURCE_LOCALE ? placeholder : `ترجمه ${LOCALE_INFO[locale].adminName} ${subject}...`}
      />
      {error ? <p className="mt-1.5 text-xs text-[#DC2626]">{error}</p> : hint && <p className="mt-1.5 text-xs leading-relaxed text-[#5D6B82]">{hint}</p>}
    </div>
  );
};
