'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ClipboardList, Eye, EyeOff, ExternalLink, ListChecks, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { ServiceAdminRow } from '../../../../modules/services/queries';
import { deleteService, moveService, setServiceActive } from '../../../../modules/services/actions';
import { serviceIcon } from '../../../../modules/services/icons';
import { ActiveBadge, Badge } from '../../../../components/admin/ui/Badge';
import { ButtonLink, IconButton } from '../../../../components/admin/ui/Button';
import { useConfirm } from '../../../../components/admin/ui/Confirm';
import { DataTable } from '../../../../components/admin/ui/DataTable';
import { FilterBar } from '../../../../components/admin/ui/FilterBar';
import type { Option } from '../../../../components/admin/ui/fields';
import { PageHeader } from '../../../../components/admin/ui/PageHeader';
import { useToast } from '../../../../components/admin/ui/Toast';
import { TranslationStatus } from '../../../../components/admin/ui/translations';
import { fa, toInputs } from '../../../../i18n/translated';
import { LOCALE_INFO } from '../../../../i18n/config';

const num = (n: number) => n.toLocaleString('fa-IR');
const ACTION_LINK = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#3E4C63] hover:bg-[#EEF2F8]';

/** The services list. Creating and editing a service happen on their own pages (/new and /[id]/edit). */
export const ServicesManager: React.FC<{ services: ServiceAdminRow[]; categories: Option[] }> = ({ services, categories }) => {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const edit = (row: ServiceAdminRow) => router.push(`/admins/services/${row.id}/edit`);
  const report = (result: { ok: boolean; message?: string }) => (result.ok ? toast.success(result.message ?? 'انجام شد.') : toast.error(result.message ?? 'انجام نشد.'));

  const toggleActive = async (row: ServiceAdminRow) => report(await setServiceActive(row.id, !row.isActive));

  const [moving, setMoving] = useState<number | null>(null);
  const move = async (row: ServiceAdminRow, direction: 'up' | 'down') => {
    setMoving(row.id);
    const result = await moveService(row.id, direction);
    setMoving(null);
    if (!result.ok) toast.error(result.message ?? 'انجام نشد.');
  };

  const remove = async (row: ServiceAdminRow) => {
    const message =
      row.requestCount > 0
        ? `«${fa(row.shortTitle)}» ${num(row.requestCount)} درخواست ثبت‌شده دارد و حذف نمی‌شود. برای پنهان کردن آن از سایت، غیرفعالش کنید.`
        : `خدمت «${fa(row.shortTitle)}» با همه مزایا، مراحل و پرسش‌هایش حذف شود؟ این کار قابل بازگشت نیست.`;
    if (!(await confirm({ title: 'حذف خدمت', message }))) return;
    report(await deleteService(row.id));
  };

  return (
    <>
      <PageHeader
        title="خدمات"
        tour="services"
        description="هر خدمت یک صفحه در سایت و فرم درخواست مخصوص خودش را دارد. فرم هر خدمت را از دکمه «مدیریت فرم خدمت» طراحی کنید. با فلش‌های ستون «ترتیب نمایش» جای خدمت را در همه فهرست‌های سایت تغییر دهید؛ سه خدمت اول در منوی خدمات سربرگ سایت نمایش داده می‌شوند."
        actions={
          <ButtonLink href="/admins/services/new" variant="primary" icon={Plus} tour="create-service">
            خدمت جدید
          </ButtonLink>
        }
      />

      <FilterBar
        searchPlaceholder="جستجوی عنوان یا نامک"
        filters={[
          { name: 'category', label: 'دسته', options: categories },
          { name: 'state', label: 'وضعیت', options: [{ value: 'active', label: 'فعال' }, { value: 'inactive', label: 'غیرفعال' }] },
        ]}
        tour="filters"
        searchTour="search"
      />

      <DataTable
        rows={services}
        rowKey={(row) => row.id}
        onRowClick={edit}
        tour="table"
        rowTour="table-row"
        cellTour={(_row, columnKey) => {
          switch (columnKey) {
            case 'sortOrder': return 'cell-sortOrder';
            case 'title': return 'cell-title';
            case 'category': return 'cell-category';
            case 'group': return 'cell-group';
            case 'whatsapp': return 'cell-whatsapp';
            case 'requests': return 'cell-requests';
            case 'form': return 'cell-form';
            case 'state': return 'cell-state';
            case 'translations': return 'cell-translations';
            default: return undefined;
          }
        }}
        actionsTour="row-actions"
        emptyText="خدمتی پیدا نشد. با «خدمت جدید» اولین خدمت را اضافه کنید."
        columns={[
          {
            key: 'sortOrder',
            header: 'ترتیب نمایش',
            cell: (row) => {
              const index = services.indexOf(row);
              return (
                <span className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
                  <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-[#EEF2F8] px-1.5 text-xs font-bold text-[#0E1B30]">{num(row.sortOrder)}</span>
                  <IconButton label="انتقال به بالا (جلوتر)" icon={ArrowUp} disabled={moving !== null || index === 0} onClick={() => move(row, 'up')} />
                  <IconButton label="انتقال به پایین (عقب‌تر)" icon={ArrowDown} disabled={moving !== null || index === services.length - 1} onClick={() => move(row, 'down')} />
                </span>
              );
            },
          },
          {
            key: 'title',
            header: 'خدمت',
            cell: (row) => {
              const Icon = serviceIcon(row.icon);
              return (
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E7EEFA] text-[#073C8C]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5 font-bold">
                      {fa(row.shortTitle)}
                      {row.showInsurance && (
                        <span title="اطلاعات بیمه در صفحه این خدمت نمایش داده می‌شود" className="inline-flex items-center gap-1 rounded-full bg-[#E7EEFA] px-2 py-px text-[10px] font-bold text-[#073C8C]">
                          <ShieldCheck className="h-3 w-3" />
                          بیمه
                        </span>
                      )}
                    </span>
                    <span dir="ltr" className="block text-right text-xs text-[#5D6B82]">
                      /{row.slug}
                    </span>
                  </span>
                </span>
              );
            },
          },
          { key: 'category', header: 'دسته', hideOnMobile: true, cell: (row) => row.categoryTitle },
          { key: 'group', header: 'گروه صفحه اصلی', hideOnMobile: true, cell: (row) => row.groupTitle ?? <span className="text-[#94A1B5]">—</span> },
          {
            key: 'whatsapp',
            header: 'اتصال به واتس اپ',
            cell: (row) => (
              <span title={row.whatsappNumber ? `شماره واتس‌اپ: ${row.whatsappNumber}` : 'شماره واتس‌اپ ثبت نشده است'}>
                <ActiveBadge active={Boolean(row.whatsappNumber)} />
              </span>
            ),
          },
          {
            key: 'requests',
            header: 'درخواست‌ها',
            cell: (row) => (
              <Link href={`/admins/service-requests?service=${row.id}`} onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1.5 hover:text-[#094BAF]">
                {num(row.requestCount)}
                {row.pendingCount > 0 && <Badge tone="amber">{num(row.pendingCount)} جدید</Badge>}
              </Link>
            ),
          },
          {
            key: 'form',
            header: 'فرم درخواست',
            hideOnMobile: true,
            cell: (row) => (
              <Link href={`/admins/services/${row.id}/form`} onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1.5 text-[#3E4C63] hover:text-[#094BAF]">
                <ListChecks className="h-4 w-4" />
                {row.formFieldCount > 0 ? `${num(row.formFieldCount)} فیلد` : <span className="text-[#94A1B5]">فقط نام و تماس</span>}
              </Link>
            ),
          },
          {
            key: 'state',
            header: 'وضعیت',
            cell: (row) => (
              <span className="flex flex-col items-start gap-1">
                <ActiveBadge active={row.isActive} />
                <span className="text-[11px] text-[#5D6B82]">{row.activeLanguages.map((locale) => LOCALE_INFO[locale].adminName).join('، ')}</span>
              </span>
            ),
          },
          {
            key: 'translations',
            header: 'ترجمه',
            hideOnMobile: true,
            cell: (row) => (
              <TranslationStatus
                values={{ title: toInputs(row.translations.title), shortTitle: toInputs(row.translations.shortTitle), content: toInputs(row.translations.content) }}
              />
            ),
          },
        ]}
        actions={(row) => (
          <>
            <a href={`/fa/services/${row.slug}`} target="_blank" rel="noreferrer" title="مشاهده در سایت" aria-label="مشاهده در سایت" className={ACTION_LINK}>
              <ExternalLink className="h-4 w-4" />
            </a>
            <Link href={`/admins/services/${row.id}/form`} title="مدیریت فرم خدمت" aria-label="مدیریت فرم خدمت" className={ACTION_LINK}>
              <ListChecks className="h-4 w-4" />
            </Link>
            <Link href={`/admins/service-requests?service=${row.id}`} title="درخواست‌های این خدمت" aria-label="درخواست‌های این خدمت" className={ACTION_LINK}>
              <ClipboardList className="h-4 w-4" />
            </Link>
            <IconButton label={row.isActive ? 'غیرفعال کردن' : 'فعال کردن'} icon={row.isActive ? EyeOff : Eye} onClick={() => toggleActive(row)} />
            <IconButton label="ویرایش" icon={Pencil} onClick={() => edit(row)} />
            <IconButton label="حذف" icon={Trash2} tone="danger" onClick={() => remove(row)} />
          </>
        )}
      />
    </>
  );
};
