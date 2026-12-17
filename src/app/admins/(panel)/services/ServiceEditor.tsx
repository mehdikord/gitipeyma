'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ClipboardList, Eye, FileText, FolderOpen, ImageIcon, LayoutList, ListChecks, Save, Search, Settings2 } from 'lucide-react';
import type { ServiceForEdit } from '../../../../modules/services/queries';
import { saveService } from '../../../../modules/services/actions';
import { SERVICE_ICONS, serviceIcon } from '../../../../modules/services/icons';
import { Badge } from '../../../../components/admin/ui/Badge';
import { Button, ButtonLink } from '../../../../components/admin/ui/Button';
import { CheckboxGroup, FormAlert, FormGrid, NumberInput, Option, Select, Switch, TextInput } from '../../../../components/admin/ui/fields';
import { ImageField } from '../../../../components/admin/ui/ImageField';
import { ListField } from '../../../../components/admin/ui/ListField';
import { TransRichText } from '../../../../components/admin/ui/TransRichText';
import { useForm } from '../../../../components/admin/ui/useForm';
import { LanguageTabs, TranslatedInput, TranslationProvider, TransTextArea, TransTextInput, useEditingLocale } from '../../../../components/admin/ui/translations';
import { CARD } from '../../../../components/admin/ui/styles';
import { LOCALES, LOCALE_INFO, SOURCE_LOCALE, type Locale } from '../../../../i18n/config';
import { emptyTranslated, toInputs } from '../../../../i18n/translated';
import { TourButton } from '../../../../components/admin/tour/tour-button';

type Values = {
  title: TranslatedInput;
  shortTitle: TranslatedInput;
  slug: string;
  serviceCategoryId: string;
  serviceGroupId: string;
  categoryLabel: TranslatedInput;
  eyebrow: TranslatedInput;
  badge: TranslatedInput;
  icon: string;
  image: string;
  summary: TranslatedInput;
  content: TranslatedInput;
  isActive: boolean;
  activeLanguages: Locale[];
  isHighlighted: boolean;
  showInsurance: boolean;
  whatsappNumber: string;
  sortOrder: string;
  features: { title: TranslatedInput }[];
  steps: { title: TranslatedInput; description: TranslatedInput }[];
  faqs: { question: TranslatedInput; answer: TranslatedInput }[];
};

const ICON_OPTIONS: Option[] = Object.entries(SERVICE_ICONS).map(([value, { label }]) => ({ value, label }));

const LANGUAGE_OPTIONS: Option[] = LOCALES.map((locale) => ({ value: locale, label: LOCALE_INFO[locale].adminName }));

const fa = (n: number) => n.toLocaleString('fa-IR');
const persianDate = (value: string) => new Date(value).toLocaleString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const valuesOf = (service: ServiceForEdit | null, defaults: { categoryId: string; sortOrder: number }): Values => ({
  title: service ? toInputs(service.title) : emptyTranslated(),
  shortTitle: service ? toInputs(service.shortTitle) : emptyTranslated(),
  slug: service?.slug ?? '',
  serviceCategoryId: service ? String(service.serviceCategoryId) : defaults.categoryId,
  serviceGroupId: service?.serviceGroupId ? String(service.serviceGroupId) : '',
  categoryLabel: service ? toInputs(service.categoryLabel) : emptyTranslated(),
  eyebrow: service ? toInputs(service.eyebrow) : emptyTranslated(),
  badge: service ? toInputs(service.badge) : emptyTranslated(),
  icon: service?.icon ?? '',
  image: service?.image ?? '',
  summary: service ? toInputs(service.summary) : emptyTranslated(),
  content: service ? toInputs(service.content) : emptyTranslated(),
  isActive: service?.isActive ?? true,
  activeLanguages: service?.activeLanguages ?? [...LOCALES],
  isHighlighted: service?.isHighlighted ?? false,
  showInsurance: service?.showInsurance ?? false,
  whatsappNumber: service?.whatsappNumber ?? '',
  sortOrder: String(service?.sortOrder ?? defaults.sortOrder),
  features: service?.features.map((feature) => ({ title: toInputs(feature.title) })) ?? [],
  steps: service?.steps.map((step) => ({ title: toInputs(step.title), description: toInputs(step.description) })) ?? [],
  faqs: service?.faqs.map((faq) => ({ question: toInputs(faq.question), answer: toInputs(faq.answer) })) ?? [],
});

const Card: React.FC<{ title: string; icon: React.ElementType; children: React.ReactNode; actions?: React.ReactNode; description?: string }> = ({
  title,
  icon: Icon,
  children,
  actions,
  description,
}) => (
  <section className={`${CARD} p-4 sm:p-5`}>
    <div className="mb-4 flex items-start justify-between gap-2">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-black text-[#073C8C]">
          <Icon className="h-4 w-4" />
          {title}
        </h2>
        {description && <p className="mt-1 text-xs leading-relaxed text-[#5D6B82]">{description}</p>}
      </div>
      {actions}
    </div>
    {children}
  </section>
);

const DETAIL_TABS = [
  { id: 'features', label: 'مزایا' },
  { id: 'steps', label: 'مراحل انجام کار' },
  { id: 'faqs', label: 'پرسش‌های متداول' },
] as const;

/** How the service will look in Google and on its card, in the language being edited. */
const SnippetPreview: React.FC<{ values: Values }> = ({ values }) => {
  const { locale } = useEditingLocale();
  const title = values.title[locale] || values.title[SOURCE_LOCALE];
  const written = values.summary[locale].trim();
  const description = written || textOf(values.content[locale]).slice(0, 160);
  const fullTitle = title ? `${title} | Royal Travel` : '';
  const dir = LOCALE_INFO[locale].dir;
  return (
    <div className="rounded-lg border border-[#E2E8F1] bg-[#FAFBFD] p-4">
      <p className="mb-2 text-[11px] font-bold text-[#94A1B5]">پیش‌نمایش در نتایج گوگل ({LOCALE_INFO[locale].adminName})</p>
      <div dir={dir} lang={locale} className="font-[Arial,sans-serif]">
        <p dir="ltr" className={`truncate text-xs text-[#3E4C63] ${dir === 'rtl' ? 'text-right' : ''}`}>
          …/{locale}/services/{values.slug || '…'}
        </p>
        <p className="mt-0.5 truncate text-lg leading-snug text-[#1A0DAB]">{fullTitle || 'عنوان خدمت'}</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-[#4D5156]">{description || 'توضیح کوتاه یا ابتدای متن صفحه اینجا نمایش داده می‌شود.'}</p>
      </div>
      <p className="mt-3 text-[11px] text-[#5D6B82]">
        {written ? `توضیح: ${fa(description.length)} کاراکتر (بهتر است ۷۰ تا ۱۶۰)` : 'توضیح کوتاه نوشته نشده؛ ابتدای متن صفحه استفاده می‌شود.'}
      </p>
    </div>
  );
};

export const ServiceEditor: React.FC<{ service: ServiceForEdit | null; categories: Option[]; groups: Option[]; nextSortOrder: number }> = ({
  service,
  categories,
  groups,
  nextSortOrder,
}) => {
  const router = useRouter();
  const initial = valuesOf(service, { categoryId: categories[0]?.value ?? '', sortOrder: nextSortOrder });
  const form = useForm<Values>(initial);
  const { values, set, errors, errorsAt } = form;
  const saved = useRef(JSON.stringify(initial));
  const [, rerender] = useState(0);
  const [detailTab, setDetailTab] = useState<(typeof DETAIL_TABS)[number]['id']>('features');
  const dirty = JSON.stringify(values) !== saved.current;
  const Icon = serviceIcon(values.icon || null);

  // Leaving with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = () => {
    const snapshot = values;
    form.submit(() => saveService(service?.id ?? null, values), {
      onSuccess: (result) => {
        saved.current = JSON.stringify(snapshot);
        rerender((n) => n + 1);
        const data = result.data as { id: number; slug: string } | undefined;
        if (!service && data) router.replace(`/admins/services/${data.id}/edit`);
        else router.refresh();
      },
    });
  };

  // Ctrl+S saves
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const listHasError = (list: string) => Object.keys(errors).some((key) => key === list || key.startsWith(`${list}.`));
  const counts = { features: values.features.length, steps: values.steps.length, faqs: values.faqs.length };

  return (
    <TranslationProvider>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        {/* Header: where we are and the save button, always in reach */}
        <div className="sticky top-16 z-10 -mx-4 mb-5 border-b border-[#E2E8F1] bg-[#F4F6FA]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <Link href="/admins/services" className="mb-1 inline-flex items-center gap-1 text-xs font-bold text-[#5D6B82] hover:text-[#094BAF]">
                <ArrowRight className="h-3.5 w-3.5" />
                همه خدمات
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <h1 data-tour="page-title" className="truncate text-xl font-black text-[#0E1B30]">{service ? 'ویرایش خدمت' : 'افزودن خدمت'}</h1>
                {service && <Badge tone={service.isActive ? 'green' : 'gray'}>{service.isActive ? 'فعال در سایت' : 'غیرفعال'}</Badge>}
                {dirty && <Badge tone="amber">تغییرات ذخیره‌نشده</Badge>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!service && <TourButton tour="servicesNew" />}
              {service?.isActive && (
                <a href={`/fa/services/${service.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D4DCE8] bg-white px-4 text-sm font-bold text-[#0E1B30] hover:bg-[#F4F6FA]">
                  <Eye className="h-4 w-4" />
                  <span className="sr-only sm:not-sr-only">مشاهده در سایت</span>
                </a>
              )}
              <Button type="submit" icon={Save} loading={form.pending} data-tour="editor-save">
                {service ? 'ذخیره تغییرات' : 'افزودن خدمت'}
              </Button>
            </div>
          </div>
        </div>

        <FormAlert message={form.formError} />

        <div className={`${CARD} mb-5 overflow-hidden`} data-tour="language-tabs">
          <LanguageTabs values={values} errors={errors} setValues={form.setValues} />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Main column: what the service page says */}
          <div className="min-w-0 space-y-5 lg:col-span-8">
            <Card title="اطلاعات اصلی" icon={FileText}>
              <div className="space-y-4">
                <FormGrid>
                  <TransTextInput label="عنوان کامل" required name="title" hint="عنوان بالای صفحه خدمت." value={values.title} onChange={(v) => set('title', v)} errors={errors} tour="field-title" />
                  <TransTextInput label="عنوان کوتاه" required name="shortTitle" hint="در منوها، فوتر و فرم‌ها." value={values.shortTitle} onChange={(v) => set('shortTitle', v)} errors={errors} tour="field-shortTitle" />
                </FormGrid>
                <TextInput
                  label="نامک (آدرس صفحه)"
                  required
                  ltr
                  placeholder="cargo-express-postal"
                  hint={
                    <span dir="ltr" className="inline-block">
                      /fa/services/{values.slug || <span className="text-[#94A1B5]">...</span>}
                      <span dir="rtl" className="mr-2 text-[#94A1B5]">
                        — برای همه زبان‌ها یکی است.
                      </span>
                    </span>
                  }
                  value={values.slug}
                  onChange={(v) => set('slug', v)}
                  error={errors.slug}
                  tour="field-slug"
                />
                <TextInput
                  label="شماره واتس‌اپ (اختیاری)"
                  ltr
                  placeholder="905367008090"
                  hint="فقط ارقام با کد کشور، بدون + و صفر. اگر پر شود، دکمه واتس‌اپ در صفحه این خدمت نمایش داده می‌شود."
                  value={values.whatsappNumber}
                  onChange={(v) => set('whatsappNumber', v)}
                  error={errors.whatsappNumber}
                  tour="field-whatsappNumber"
                />
                <FormGrid>
                  <TransTextInput label="نشان (اختیاری)" name="badge" hint="بالای عنوان، مثل «سرویس ویژه روزانه»." value={values.badge} onChange={(v) => set('badge', v)} errors={errors} tour="field-badge" />
                  <TransTextInput label="متن بالای عنوان (اختیاری)" name="eyebrow" value={values.eyebrow} onChange={(v) => set('eyebrow', v)} errors={errors} tour="field-eyebrow" />
                </FormGrid>
              </div>
            </Card>

            <Card title="محتوای صفحه" icon={LayoutList} description="متن کامل صفحه خدمت: تیتر، پاراگراف، فهرست، نقل‌قول، لینک، تصویر و جدول. تصویر را می‌توانید مستقیم در متن بکشید و رها کنید یا جای‌گذاری کنید.">
              <div data-tour="field-content">
                <TransRichText
                  label="متن صفحه خدمت"
                  subject="متن صفحه خدمت"
                  folder="services"
                  placeholder="متن صفحه خدمت را اینجا بنویسید..."
                  value={values.content}
                  onChange={(v) => set('content', v)}
                  error={errors.content}
                />
              </div>
            </Card>

            <Card title="جزئیات صفحه" icon={ListChecks} description="مزایا، مراحل و پرسش‌ها هر کدام بخش جداگانه‌ای در صفحه خدمت دارند؛ بخشی که خالی بماند در سایت نمایش داده نمی‌شود.">
              <div role="tablist" aria-label="جزئیات صفحه" data-tour="detail-tabs" className="-mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-[#E2E8F1]">
                {DETAIL_TABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={detailTab === item.id}
                    onClick={() => setDetailTab(item.id)}
                    className={`relative shrink-0 px-3 py-2.5 text-[13px] font-bold transition-colors ${detailTab === item.id ? 'text-[#094BAF]' : 'text-[#5D6B82] hover:text-[#0E1B30]'}`}
                  >
                    {item.label} ({fa(counts[item.id])})
                    {listHasError(item.id) && <span aria-label="دارای خطا" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#DC2626]" />}
                    {detailTab === item.id && <span aria-hidden="true" className="absolute inset-x-2 -bottom-px h-0.5 bg-[#094BAF]" />}
                  </button>
                ))}
              </div>

              {detailTab === 'features' && (
                <ListField
                  label="مزایای این خدمت"
                  addLabel="افزودن مزیت"
                  items={values.features}
                  onChange={(items) => set('features', items)}
                  newItem={() => ({ title: emptyTranslated() })}
                  error={errors.features}
                  tour="field-features"
                  itemTour="field-features-item"
                  renderItem={(item, update, index) => (
                    <TransTextInput label="متن مزیت" name="title" value={item.title} onChange={(title) => update({ title })} errors={errorsAt('features', index)} />
                  )}
                />
              )}

              {detailTab === 'steps' && (
                <ListField
                  label="مراحل انجام کار"
                  addLabel="افزودن مرحله"
                  items={values.steps}
                  onChange={(items) => set('steps', items)}
                  newItem={() => ({ title: emptyTranslated(), description: emptyTranslated() })}
                  error={errors.steps}
                  tour="field-steps"
                  itemTour="field-steps-item"
                  renderItem={(item, update, index) => (
                    <div className="space-y-3">
                      <TransTextInput label="عنوان مرحله" name="title" value={item.title} onChange={(title) => update({ title })} errors={errorsAt('steps', index)} />
                      <TransTextArea label="توضیح" name="description" rows={2} value={item.description} onChange={(description) => update({ description })} errors={errorsAt('steps', index)} />
                    </div>
                  )}
                />
              )}

              {detailTab === 'faqs' && (
                <ListField
                  label="پرسش‌های متداول"
                  addLabel="افزودن پرسش"
                  items={values.faqs}
                  onChange={(items) => set('faqs', items)}
                  newItem={() => ({ question: emptyTranslated(), answer: emptyTranslated() })}
                  error={errors.faqs}
                  tour="field-faqs"
                  itemTour="field-faqs-item"
                  renderItem={(item, update, index) => (
                    <div className="space-y-3">
                      <TransTextInput label="پرسش" name="question" value={item.question} onChange={(question) => update({ question })} errors={errorsAt('faqs', index)} />
                      <TransTextArea label="پاسخ" name="answer" rows={3} value={item.answer} onChange={(answer) => update({ answer })} errors={errorsAt('faqs', index)} />
                    </div>
                  )}
                />
              )}
            </Card>

            <Card title="سئو و کارت خدمت" icon={Search}>
              <div className="space-y-4">
                <TransTextArea
                  label="توضیح کوتاه (اختیاری)"
                  name="summary"
                  rows={2}
                  hint="فقط برای کارت خدمت در صفحه اصلی و فهرست خدمات، منوی سربرگ و توضیح گوگل؛ در متن صفحه نیست. خالی بماند، ابتدای متن صفحه استفاده می‌شود."
                  value={values.summary}
                  onChange={(v) => set('summary', v)}
                  errors={errors}
                  tour="field-summary"
                />
                <div data-tour="snippet-preview">
                  <SnippetPreview values={values} />
                </div>
              </div>
            </Card>
          </div>

          {/* Sidebar: how the service is shown and filed */}
          <aside className="space-y-5 lg:col-span-4">
            <Card title="نمایش" icon={Settings2}>
              <div className="space-y-4">
                <Switch label="فعال" hint="غیرفعال‌ها در سایت دیده نمی‌شوند." checked={values.isActive} onChange={(v) => set('isActive', v)} tour="field-isActive" />
                <CheckboxGroup
                  label="زبان‌های فعال"
                  hint="خدمت فقط در نسخه‌های زبانی انتخاب‌شده سایت نمایش داده می‌شود و فرم آن فعال است؛ در زبان‌های دیگر دیده نمی‌شود."
                  required
                  values={values.activeLanguages}
                  options={LANGUAGE_OPTIONS}
                  onChange={(v) => set('activeLanguages', v as Locale[])}
                  error={errors.activeLanguages}
                  tour="field-activeLanguages"
                />
                <Switch label="خدمت ویژه" checked={values.isHighlighted} onChange={(v) => set('isHighlighted', v)} tour="field-isHighlighted" />
                <Switch
                  label="نمایش اطلاعات بیمه"
                  hint="بخش «ارسال با بیمه بی‌قیدوشرط» صفحه اصلی، زیر محتوای همین خدمت نمایش داده می‌شود. متن هزینه آن از تنظیمات سایت خوانده می‌شود."
                  checked={values.showInsurance}
                  onChange={(v) => set('showInsurance', v)}
                  tour="field-showInsurance"
                />
                <NumberInput
                  label="ترتیب نمایش"
                  min={0}
                  hint="عدد کمتر، جلوتر؛ در همه فهرست‌های سایت و منوی سربرگ (سه خدمت اول)."
                  value={values.sortOrder}
                  onChange={(v) => set('sortOrder', v)}
                  error={errors.sortOrder}
                  tour="field-sortOrder"
                />
                {service && (
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-[#F4F6FA] p-3 text-xs">
                    <dt className="text-[#5D6B82]">ایجاد</dt>
                    <dd className="font-bold">{persianDate(service.createdAt)}</dd>
                    <dt className="text-[#5D6B82]">آخرین ویرایش</dt>
                    <dd className="font-bold">{persianDate(service.updatedAt)}</dd>
                  </dl>
                )}
                <p className="text-[11px] leading-relaxed text-[#94A1B5]">میان‌بر ذخیره: Ctrl + S</p>
              </div>
            </Card>

            <Card title="دسته‌بندی" icon={FolderOpen}>
              <div className="space-y-4">
                <Select label="دسته‌بندی" required placeholder="انتخاب کنید" value={values.serviceCategoryId} onChange={(v) => set('serviceCategoryId', v)} options={categories} error={errors.serviceCategoryId} tour="field-serviceCategoryId" />
                <Select
                  label="گروه در صفحه اصلی"
                  placeholder="بدون گروه (در نقشه خدمات صفحه اصلی نیست)"
                  value={values.serviceGroupId}
                  onChange={(v) => set('serviceGroupId', v)}
                  options={groups}
                  error={errors.serviceGroupId}
                  tour="field-serviceGroupId"
                />
                <TransTextInput label="برچسب دسته (اختیاری)" name="categoryLabel" hint="خالی بماند، عنوان دسته نمایش داده می‌شود." value={values.categoryLabel} onChange={(v) => set('categoryLabel', v)} errors={errors} tour="field-categoryLabel" />
              </div>
            </Card>

            <Card title="آیکن و تصویر" icon={ImageIcon}>
              <div className="space-y-4">
                <div className="flex items-end gap-3">
                  <span aria-hidden="true" className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E7EEFA] text-[#073C8C]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <Select label="آیکن" placeholder="پیش‌فرض" className="flex-1" value={values.icon} onChange={(v) => set('icon', v)} options={ICON_OPTIONS} error={errors.icon} tour="field-icon" />
                </div>
                <ImageField label="تصویر خدمت" folder="services" value={values.image} onChange={(v) => set('image', v)} error={errors.image} hint="بالای صفحه خدمت و روی کارت‌ها." tour="field-image" />
              </div>
            </Card>

            {service && (
              <Card title="فرم و درخواست‌ها" icon={ClipboardList}>
                <div className="space-y-2">
                  <ButtonLink href={`/admins/services/${service.id}/form`} icon={ListChecks} className="w-full">
                    مدیریت فرم خدمت ({service.formFieldCount > 0 ? `${fa(service.formFieldCount)} فیلد` : 'فقط نام و تماس'})
                  </ButtonLink>
                  <ButtonLink href={`/admins/service-requests?service=${service.id}`} icon={ClipboardList} className="w-full">
                    درخواست‌های این خدمت ({fa(service.requestCount)})
                  </ButtonLink>
                </div>
              </Card>
            )}
          </aside>
        </div>
      </form>
    </TranslationProvider>
  );
};
