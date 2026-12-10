import { LOCALES, Locale } from '../../i18n/config';
import type { Prisma } from '../../generated/prisma/client';

// The languages a service is published in, stored as a JSON list (["fa", "en", "tr"]).
// A row written before the column existed — or with nothing usable in it — counts as every language,
// so older services never disappear from a language by accident.
export function serviceLanguages(value: unknown): Locale[] {
  if (!Array.isArray(value)) return [...LOCALES];
  const languages = LOCALES.filter((locale) => value.includes(locale));
  return languages.length ? languages : [...LOCALES];
}

export function serviceInLocale(value: unknown, locale: Locale): boolean {
  return serviceLanguages(value).includes(locale);
}

/**
 * Prisma filter for "published in this language", for the site's own queries.
 * `array_contains` tests membership in the JSON array, so the bare locale is the candidate.
 */
export function serviceLocaleFilter(locale: Locale): Prisma.ServiceWhereInput {
  return { activeLanguages: { array_contains: locale } };
}
