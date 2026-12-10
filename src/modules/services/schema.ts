import { z } from 'zod';
import { flag, id, imagePath, optionalId, optionalText, slug, sortOrder, translatedText } from '../../lib/validation';
import { LOCALES } from '../../i18n/config';

export const serviceSchema = z.object({
  title: translatedText('عنوان کامل', 255, { required: true }),
  shortTitle: translatedText('عنوان کوتاه', 255, { required: true }),
  slug: slug(),
  serviceCategoryId: id('دسته‌بندی'),
  serviceGroupId: optionalId,
  categoryLabel: translatedText('برچسب دسته'),
  eyebrow: translatedText('متن بالای عنوان'),
  badge: translatedText('نشان'),
  icon: optionalText('آیکن', 50),
  image: imagePath(),
  // For cards, menus and search results; empty: made from the start of the page's text
  summary: translatedText('توضیح کوتاه', 500),
  // The page's body: HTML from the rich text editor, cleaned in the action
  content: translatedText('محتوای صفحه', 400_000),
  isActive: flag,
  // At least one language must stay picked, or the service would exist nowhere on the site
  activeLanguages: z.array(z.enum(LOCALES)).min(1, { error: 'حداقل یک زبان فعال انتخاب کنید.' }),
  isHighlighted: flag,
  // The home page's cargo insurance section, under the service page's text
  showInsurance: flag,
  sortOrder,
  features: z.array(z.object({ title: translatedText('متن ویژگی', 500, { required: true }) })).max(30, { error: 'حداکثر ۳۰ ویژگی.' }).default([]),
  steps: z
    .array(z.object({ title: translatedText('عنوان مرحله', 255, { required: true }), description: translatedText('توضیح مرحله', 2000, { required: true }) }))
    .max(12, { error: 'حداکثر ۱۲ مرحله.' })
    .default([]),
  faqs: z
    .array(z.object({ question: translatedText('پرسش', 500, { required: true }), answer: translatedText('پاسخ', 3000, { required: true }) }))
    .max(30, { error: 'حداکثر ۳۰ پرسش.' })
    .default([]),
});

export type ServiceInput = z.input<typeof serviceSchema>;
