import 'server-only';
import { GoogleGenAI } from '@google/genai';

/**
 * Machine translation for the admin panel's "auto translate" button, with Gemini.
 * Persian text goes in; English and/or Turkish come back. HTML from the rich text editor keeps its
 * markup: only the words (and image alt text) are translated.
 *
 * Needs GEMINI_API_KEY in .env (from https://aistudio.google.com/apikey). GEMINI_TRANSLATE_MODEL
 * picks another model; the default alias always points at Google's current Flash model.
 */

export type TranslateTarget = 'en' | 'tr';
export type TranslateItem = { id: number; text: string; html: boolean; targets: TranslateTarget[] };
export type TranslateResult = { id: number; en?: string; tr?: string };

const DEFAULT_MODEL = 'gemini-flash-latest';

export class TranslateSetupError extends Error {}

let client: GoogleGenAI | null = null;
const gemini = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new TranslateSetupError('کلید Gemini تنظیم نشده است. GEMINI_API_KEY را در فایل .env سرور وارد و سایت را دوباره راه‌اندازی کنید.');
  client ??= new GoogleGenAI({ apiKey });
  return client;
};

const INSTRUCTIONS = `You translate the website content of Royal Travel (Persian: رویال تراول), the official agency of Giti Peyma (گیتی پیما) in Turkey. It offers VIP coach travel, cargo and customs clearance, currency exchange and SWIFT transfers, legal services, company registration and residency between Iran and Turkey.

You receive a JSON array of items. Each has an "id", a Persian "text", an "html" flag and "targets": the languages to translate into ("en" = English, "tr" = Turkish).
Return a JSON array with one object per item: its "id" and a translation under each of its target language codes. Never skip an item.

Rules:
- Translate faithfully and naturally, in the clear, professional tone of a service company's website. Do not add, explain or leave out anything.
- Keep the same form: a short label stays a short label, a title stays a title, line breaks stay where they are.
- Brand names: رویال تراول → "Royal Travel", گیتی پیما → "Giti Peyma". Cities in their usual spelling: Tehran / Tahran, Tabriz / Tebriz, Istanbul / İstanbul, Ankara.
- Leave unchanged: placeholders in curly braces such as {name}, URLs, e-mail addresses, phone numbers, codes and any text already in Latin letters.
- Write numbers with Western digits (0-9).
- When "html" is true the text is HTML: translate only the visible text and the alt and title attributes; keep every tag, attribute, style and their order exactly as they are, and return valid HTML.`;

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: { id: { type: 'integer' }, en: { type: 'string' }, tr: { type: 'string' } },
    required: ['id'],
  },
};

// Thrown for a failure the admin can act on, with its explanation in Persian
export class TranslateServiceError extends Error {}

/** Gemini's errors in words an admin can act on; anything else is left as it is. */
function explain(error: unknown): unknown {
  const status = (error as { status?: number })?.status;
  const message = String((error as Error)?.message ?? '');
  // Google's HTML "403 Forbidden" page instead of an API error: the server's network is blocked by region
  if (status === 403 && /<!DOCTYPE|Forbidden|does not have permission/i.test(message) && !/API_KEY|PERMISSION_DENIED/.test(message)) {
    return new TranslateSetupError(
      'گوگل دسترسی سرور سایت به Gemini را مسدود کرده است (محدودیت منطقه‌ای؛ از اینترنت ایران در دسترس نیست). روی سرور خارج از ایران کار می‌کند؛ روی این سیستم باید VPN در حالت کل سیستم (TUN) روشن باشد.',
    );
  }
  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(message)) return new TranslateSetupError('کلید GEMINI_API_KEY معتبر نیست. کلید را دوباره از aistudio.google.com/apikey کپی کنید.');
  if (status === 403 || /PERMISSION_DENIED/.test(message)) return new TranslateSetupError('کلید Gemini اجازه این درخواست را ندارد. در Google AI Studio بررسی کنید کلید فعال است.');
  if (status === 429) return new TranslateServiceError('سقف درخواست‌های رایگان Gemini موقتاً پر شده است. یک دقیقه بعد دوباره روی «ترجمه خودکار» بزنید؛ فیلدهای ترجمه‌شده دوباره ترجمه نمی‌شوند.');
  if (status === 404) return new TranslateSetupError('مدل Gemini تعیین‌شده پیدا نشد. GEMINI_TRANSLATE_MODEL را در .env بررسی یا حذف کنید.');
  return error;
}

/** Translates a batch; the result has an entry for every item that came back with its translations. */
export async function translateBatch(items: TranslateItem[]): Promise<TranslateResult[]> {
  if (items.length === 0) return [];
  // The free tier answers "too many requests" or "overloaded" now and then; a short wait usually clears it
  const waits = [1500, 4000];
  for (let attempt = 0; ; attempt++) {
    try {
      return await requestBatch(items);
    } catch (error) {
      const status = (error as { status?: number })?.status;
      const passing = status === 429 || status === 500 || status === 503;
      if (!passing || attempt >= waits.length) throw explain(error);
      await new Promise((resolve) => setTimeout(resolve, waits[attempt]));
    }
  }
}

async function requestBatch(items: TranslateItem[]): Promise<TranslateResult[]> {
  const response = await gemini().models.generateContent({
    model: process.env.GEMINI_TRANSLATE_MODEL?.trim() || DEFAULT_MODEL,
    contents: JSON.stringify(items),
    config: {
      systemInstruction: INSTRUCTIONS,
      responseMimeType: 'application/json',
      responseJsonSchema: SCHEMA,
      temperature: 0.2,
    },
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(response.text ?? '');
  } catch {
    throw new Error('Gemini returned something other than JSON.');
  }
  if (!Array.isArray(parsed)) throw new Error('Gemini returned something other than a list.');

  const wanted = new Map(items.map((item) => [item.id, item]));
  const results: TranslateResult[] = [];
  for (const entry of parsed as Record<string, unknown>[]) {
    const item = wanted.get(Number(entry?.id));
    if (!item) continue;
    const result: TranslateResult = { id: item.id };
    for (const target of item.targets) {
      const text = entry[target];
      if (typeof text === 'string' && text.trim()) result[target] = text.trim();
    }
    results.push(result);
  }
  return results;
}
