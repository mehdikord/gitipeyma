'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles, TriangleAlert, X } from 'lucide-react';
import { autoTranslate, type TranslateBatchInput } from '../../../modules/translation/actions';
import { LOCALES, SOURCE_LOCALE } from '../../../i18n/config';
import { FOCUS } from './styles';
import type { TranslatedInput } from './translations';

/**
 * The "auto translate" button of a multilingual form. It finds every field (lists included) whose
 * Persian text is written but whose English or Turkish is empty, has them translated in slices,
 * and fills only those empty languages: whatever the admin already wrote is never touched. Nothing
 * is saved; the admin reviews the text and submits the form as usual.
 */

type Target = 'en' | 'tr';
type Path = (string | number)[];
// A form's values; the button only reads and rewrites the { fa, en, tr } fields inside them
type Values = unknown;
// Any form's setValues (from useForm); the button rewrites only the { fa, en, tr } fields inside
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SetValues = React.Dispatch<React.SetStateAction<any>>;

const TARGETS = LOCALES.filter((locale): locale is Target => locale !== SOURCE_LOCALE);
const NAMES: Record<Target, string> = { en: 'انگلیسی', tr: 'ترکی' };
// Text from the rich text editor; translated with its markup kept
const HTML = /<\/?(p|h[1-6]|ul|ol|li|div|figure|table|img|blockquote|pre|br|strong|em|a|span|hr)\b[^>]*>/i;
// A long body is cut at its paragraphs, so no single request is too big for the model
const PART_SIZE = 6000;
const BATCH_CHARACTERS = 9000;
const BATCH_ITEMS = 30;
const PARALLEL = 2;

const fa = (n: number) => n.toLocaleString('fa-IR');

const isTranslated = (value: unknown): value is TranslatedInput =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value) && LOCALES.every((locale) => typeof (value as Record<string, unknown>)[locale] === 'string');

function findFields(value: unknown, path: Path = [], found: { path: Path; field: TranslatedInput }[] = []) {
  if (isTranslated(value)) found.push({ path, field: value });
  else if (Array.isArray(value)) value.forEach((item, index) => findFields(item, [...path, index], found));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => findFields(item, [...path, key], found));
  return found;
}

type Job = { path: Path; source: string; html: boolean; targets: Target[]; parts: string[] };

/** What the button would do now: the fields to translate, and those it must skip for want of Persian text. */
export function planTranslation(values: Values) {
  const jobs: Job[] = [];
  let withoutPersian = 0;
  for (const { path, field } of findFields(values)) {
    const targets = TARGETS.filter((locale) => !field[locale].trim());
    if (!targets.length) continue;
    const source = field[SOURCE_LOCALE].trim();
    if (!source) {
      // Written in another language only: nothing to translate from
      if (LOCALES.some((locale) => field[locale].trim())) withoutPersian++;
      continue;
    }
    const html = HTML.test(source);
    jobs.push({ path, source: field[SOURCE_LOCALE], html, targets, parts: html && source.length > PART_SIZE ? splitHtml(source) : [source] });
  }
  return { jobs, withoutPersian };
}

const escapeText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** HTML cut between its top-level blocks into pieces of about PART_SIZE characters. */
function splitHtml(html: string): string[] {
  const template = document.createElement('template');
  template.innerHTML = html;
  const parts: string[] = [];
  let current = '';
  for (const node of Array.from(template.content.childNodes)) {
    const piece = node.nodeType === Node.ELEMENT_NODE ? (node as Element).outerHTML : escapeText(node.textContent ?? '');
    if (current && current.length + piece.length > PART_SIZE) {
      parts.push(current);
      current = '';
    }
    current += piece;
  }
  if (current.trim()) parts.push(current);
  return parts.length ? parts : [html];
}

function updateAt(root: unknown, path: Path, update: (field: TranslatedInput) => TranslatedInput): unknown {
  if (!path.length) return isTranslated(root) ? update(root) : root;
  const [key, ...rest] = path;
  if (Array.isArray(root)) {
    if (typeof key !== 'number' || key >= root.length) return root;
    const copy = [...root];
    copy[key] = updateAt(root[key], rest, update);
    return copy;
  }
  if (!root || typeof root !== 'object' || !(String(key) in root)) return root;
  return { ...(root as Record<string, unknown>), [key]: updateAt((root as Record<string, unknown>)[String(key)], rest, update) };
}

type Run = { done: number; total: number; translated: number; fields: number; stopping: boolean };
type Outcome = { tone: 'success' | 'warning' | 'error'; text: string };

export const AutoTranslate: React.FC<{ values: Values; setValues: SetValues }> = ({ values, setValues }) => {
  const [run, setRun] = useState<Run | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const stopRef = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const plan = planTranslation(values);
  const busy = run !== null;

  // The progress window is a modal dialog, so it sits above a form that is itself in a modal and
  // keeps the form from being edited or submitted until the translation is over
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (busy && !dialog.open) dialog.showModal();
    if (!busy && dialog.open) dialog.close();
  }, [busy]);

  // Ctrl+S saves the article and service forms; not while their translations are still arriving
  useEffect(() => {
    if (!busy) return;
    const block = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', block, true);
    return () => window.removeEventListener('keydown', block, true);
  }, [busy]);

  const start = async () => {
    const { jobs, withoutPersian } = planTranslation(values);
    if (!jobs.length) return;
    stopRef.current = false;
    setOutcome(null);

    // Every part of every field is one item; items are packed into requests of a sensible size
    const items = jobs
      .flatMap((job, jobIndex) => job.parts.map((text, part) => ({ jobIndex, part, text, html: job.html, targets: job.targets })))
      .map((item, id) => ({ ...item, id }));
    const batches: (typeof items)[] = [];
    let batch: typeof items = [];
    let size = 0;
    for (const item of items) {
      if (batch.length && (size + item.text.length > BATCH_CHARACTERS || batch.length >= BATCH_ITEMS)) {
        batches.push(batch);
        batch = [];
        size = 0;
      }
      batch.push(item);
      size += item.text.length;
    }
    if (batch.length) batches.push(batch);

    const total = items.reduce((sum, item) => sum + item.text.length, 0);
    const received = jobs.map((job) => ({ en: new Array<string | undefined>(job.parts.length), tr: new Array<string | undefined>(job.parts.length) }));
    // Parts of each field still on their way; at 0 the field is written into the form
    const outstanding = jobs.map((job) => job.parts.length);
    const finished = new Set<number>();
    let done = 0;
    let translated = 0;
    let failedFields = 0;
    let error: string | null = null;
    setRun({ done: 0, total, translated: 0, fields: jobs.length, stopping: false });

    // A field is written into the form once all its parts are back; only its still-empty languages,
    // and only if its Persian text is the one that was translated
    const settle = (jobIndex: number) => {
      const job = jobs[jobIndex];
      const texts: Partial<Record<Target, string>> = {};
      for (const target of job.targets) {
        const parts = received[jobIndex][target];
        if (parts.every((part) => part !== undefined)) texts[target] = parts.join('');
      }
      finished.add(jobIndex);
      if (Object.keys(texts).length < job.targets.length) failedFields++;
      if (!Object.keys(texts).length) return;
      translated++;
      setValues((current: unknown) =>
        updateAt(current, job.path, (field) => {
          if (field[SOURCE_LOCALE] !== job.source) return field;
          const next = { ...field };
          for (const [target, text] of Object.entries(texts) as [Target, string][]) if (!next[target].trim()) next[target] = text;
          return next;
        }),
      );
    };

    let cursor = 0;
    const worker = async () => {
      while (cursor < batches.length && !stopRef.current && !error) {
        const slice = batches[cursor++];
        const input: TranslateBatchInput = { items: slice.map((item) => ({ id: item.id, text: item.text, html: item.html, targets: item.targets })) };
        let result: Awaited<ReturnType<typeof autoTranslate>>;
        try {
          result = await autoTranslate(input);
        } catch {
          result = { ok: false, message: 'ارتباط با سرور قطع شد. اتصال اینترنت را بررسی کنید.' };
        }
        if (!result.ok) {
          // A missing API key fails every slice the same way; stop at the first
          if (result.setup || !error) error = result.message ?? 'ترجمه انجام نشد.';
          if (result.setup) stopRef.current = true;
        }
        for (const answer of result.data ?? []) {
          const item = items[answer.id];
          if (!item) continue;
          for (const target of item.targets) if (answer[target]) received[item.jobIndex][target][item.part] = answer[target];
        }
        // A field is settled once every part of it has come back (a missing part leaves that language empty)
        for (const item of slice) if (--outstanding[item.jobIndex] === 0) settle(item.jobIndex);
        done += slice.reduce((sum, item) => sum + item.text.length, 0);
        setRun((current) => current && { ...current, done, translated });
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, worker));

    const stopped = stopRef.current && !error;
    const untouched = jobs.length - finished.size;
    setRun(null);

    const skipped = withoutPersian ? ` ${fa(withoutPersian)} فیلد متن فارسی نداشت و ترجمه نشد.` : '';
    if (translated === 0) {
      setOutcome({ tone: 'error', text: stopped ? 'ترجمه متوقف شد و فیلدی پر نشد.' : (error ?? 'ترجمه انجام نشد. دوباره تلاش کنید.') });
    } else if (stopped || error || failedFields || untouched) {
      const reason = stopped ? 'ترجمه متوقف شد.' : error ? `بخشی از ترجمه انجام نشد: ${error}` : 'ترجمه چند فیلد کامل نشد؛ دوباره روی «ترجمه خودکار» بزنید.';
      setOutcome({ tone: 'warning', text: `${fa(translated)} فیلد ترجمه شد. ${reason}${skipped} متن‌ها را بررسی و سپس فرم را ذخیره کنید.` });
    } else {
      setOutcome({ tone: 'success', text: `${fa(translated)} فیلد به ${jobs.some((job) => job.targets.length === 2) ? 'انگلیسی و ترکی' : jobs[0].targets.map((target) => NAMES[target]).join(' و ')} ترجمه شد.${skipped} متن‌ها را بررسی کنید و سپس فرم را ذخیره کنید.` });
    }
  };

  const percent = run && run.total ? Math.round((run.done / run.total) * 100) : 0;
  const count = plan.jobs.length;

  return (
    <>
      <div className="flex flex-col items-end gap-1 ms-auto">
        <button
          type="button"
          onClick={start}
          disabled={busy || count === 0}
          title={count === 0 ? 'فیلد خالی‌ای با متن فارسی برای ترجمه نیست.' : `ترجمه ${fa(count)} فیلد خالی از روی متن فارسی`}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-[#094BAF] px-3 py-1.5 text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-[#08419A] disabled:cursor-not-allowed disabled:bg-[#B8C3D4] ${FOCUS}`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          ترجمه خودکار
          {count > 0 && <span className="rounded-full bg-white/20 px-1.5 text-[11px]">{fa(count)} فیلد</span>}
        </button>
        <p className="text-[11px] leading-relaxed text-[#5D6B82]">برای ترجمه خودکار حتما باید فیلد را به زبان فارسی وارد کرده باشید.</p>
      </div>

      {outcome && !busy && (
        <div
          role="status"
          className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
            outcome.tone === 'success'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : outcome.tone === 'warning'
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {outcome.tone === 'success' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />}
          <span className="flex-1">{outcome.text}</span>
          <button type="button" aria-label="بستن پیام" onClick={() => setOutcome(null)} className="rounded p-0.5 opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="auto-translate-title"
        // Esc asks to stop rather than hiding a translation that is still running
        onCancel={(event) => {
          event.preventDefault();
          stopRef.current = true;
          setRun((current) => current && { ...current, stopping: true });
        }}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-[#E2E8F1] bg-white p-0 text-right shadow-2xl backdrop:bg-[#0E1B30]/45 backdrop:backdrop-blur-[2px]"
        dir="rtl"
      >
        {run && (
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7EEFA] text-[#094BAF]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h2 id="auto-translate-title" className="text-base font-black text-[#0E1B30]">
                  ترجمه خودکار
                </h2>
                <p className="mt-0.5 text-xs text-[#5D6B82]">
                  {run.stopping ? 'در حال توقف؛ بخشی که در حال ترجمه است تمام می‌شود...' : `ترجمه ${fa(run.fields)} فیلد خالی از روی متن فارسی`}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#3E4C63]">
                <span>{fa(run.translated)} از {fa(run.fields)} فیلد</span>
                <span dir="ltr">{fa(percent)}٪</span>
              </div>
              <div
                role="progressbar"
                aria-label="پیشرفت ترجمه"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="relative h-2.5 overflow-hidden rounded-full bg-[#EEF2F8]"
              >
                <div className="auto-translate-bar h-full rounded-full bg-[#094BAF] transition-[width] duration-500 ease-out" style={{ width: `${Math.max(percent, 4)}%` }} />
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#5D6B82]">
              تا پایان ترجمه صبر کنید. فیلدهایی که خودتان پر کرده‌اید تغییر نمی‌کنند. پس از پایان، متن‌ها را بررسی و سپس فرم را ذخیره کنید.
            </p>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={run.stopping}
                onClick={() => {
                  stopRef.current = true;
                  setRun((current) => current && { ...current, stopping: true });
                }}
                className={`inline-flex h-9 items-center rounded-lg border border-[#D4DCE8] px-4 text-[13px] font-bold text-[#3E4C63] hover:bg-[#F4F6FA] disabled:opacity-60 ${FOCUS}`}
              >
                {run.stopping ? 'در حال توقف...' : 'توقف ترجمه'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
};
