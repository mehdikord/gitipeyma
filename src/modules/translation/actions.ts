'use server';

import { z } from 'zod';
import type { ActionResult } from '../../lib/actions';
import { requireAdmin } from '../../lib/auth/currentAdmin';
import { translateBatch, TranslateResult, TranslateServiceError, TranslateSetupError } from '../../lib/translate';

// One request from the "auto translate" button: a slice of a form's empty translations. The
// browser cuts the form into slices this size, so each answer comes back quickly and the progress bar moves.
const MAX_ITEMS = 40;
const MAX_CHARACTERS = 30_000;

const batchSchema = z
  .object({
    items: z
      .array(
        z.object({
          id: z.number().int().min(0),
          text: z.string().trim().min(1).max(MAX_CHARACTERS),
          html: z.boolean(),
          targets: z.array(z.enum(['en', 'tr'])).min(1).max(2),
        }),
      )
      .min(1)
      .max(MAX_ITEMS),
  })
  .refine((batch) => batch.items.reduce((sum, item) => sum + item.text.length, 0) <= MAX_CHARACTERS);

export type TranslateBatchInput = z.input<typeof batchSchema>;
// setup: the service is not configured, so trying the next slice is pointless
export type TranslateBatchResult = ActionResult<TranslateResult[]> & { setup?: boolean };

/**
 * Persian texts of a form into English and/or Turkish, for root admins (the multilingual forms are
 * theirs). Nothing is saved: the form fills its own empty fields, and the admin saves it as usual.
 * Unlike adminAction, a success does not re-render the panel, since nothing changed on the server.
 */
export async function autoTranslate(input: TranslateBatchInput): Promise<TranslateBatchResult> {
  const admin = await requireAdmin();
  if (!admin.isRoot) return { ok: false, message: 'شما به این بخش دسترسی ندارید.' };
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'متن ارسالی برای ترجمه معتبر نیست.' };
  try {
    return { ok: true, data: await translateBatch(parsed.data.items) };
  } catch (error) {
    if (error instanceof TranslateSetupError) {
      console.error('Auto translate unavailable:', error.message);
      return { ok: false, setup: true, message: error.message };
    }
    if (error instanceof TranslateServiceError) return { ok: false, message: error.message };
    console.error('Auto translate failed:', error);
    return { ok: false, message: 'سرویس ترجمه پاسخ نداد. اتصال سرور به اینترنت را بررسی کنید و دوباره تلاش کنید.' };
  }
}
