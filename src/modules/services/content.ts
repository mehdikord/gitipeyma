import { LOCALES } from '../../i18n/config';
import { asTranslated, Translated } from '../../i18n/translated';

/**
 * A service page's body, per language, as HTML from the panel's rich text editor (stored in the
 * `content` column).
 *
 * Services written before the editor kept their text in two plain-text fields: an introduction
 * (`description`) and paragraphs separated by blank lines (`content`). Until such a service is saved
 * again in the editor, both are read here as HTML paragraphs, the introduction first, so the editor
 * opens with the old text and the site shows it unchanged. Saving clears `description`.
 */

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Text from the editor always starts with a block element; plain text never has one
const looksLikeHtml = (text: string) => /<\/?(p|h[1-6]|ul|ol|li|div|figure|table|img|blockquote|pre|hr|br)\b[^>]*>/i.test(text);

const paragraphsToHtml = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');

export function serviceBodyHtml(description: unknown, content: unknown): Translated {
  const intro = asTranslated(description);
  const body = asTranslated(content);
  const result: Translated = {};
  for (const locale of LOCALES) {
    const text = body[locale] ?? '';
    if (looksLikeHtml(text)) {
      result[locale] = text;
      continue;
    }
    const html = paragraphsToHtml(intro[locale] ?? '') + paragraphsToHtml(text);
    if (html) result[locale] = html;
  }
  return result;
}

/** A short plain-text excerpt for cards, menus and search results: whole words, about `max` characters. */
export function excerptOf(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,،.;:؛-]+$/, '')}…`;
}
