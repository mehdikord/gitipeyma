'use client';

import React from 'react';
import Link from 'next/link';
import type { CurrencyRow } from '../../../../modules/currencies/queries';
import { deleteCurrency, saveCurrency } from '../../../../modules/currencies/actions';
import { formatDateTime } from '../../../../lib/format';
import { CrudManager } from '../../../../components/admin/CrudManager';
import { ActiveBadge } from '../../../../components/admin/ui/Badge';
import { FormGrid, NumberInput, Switch, TextInput } from '../../../../components/admin/ui/fields';
import { str } from '../../../../components/admin/ui/useForm';
import { TranslatedInput, TransTextInput } from '../../../../components/admin/ui/translations';
import { emptyTranslated, fa, toInputs } from '../../../../i18n/translated';

type Values = { code: string; name: TranslatedInput; symbol: string; flag: string; rateToToman: string; isActive: boolean; sortOrder: string };

export const CurrenciesManager: React.FC<{ rows: CurrencyRow[]; feePercent: string }> = ({ rows, feePercent }) => (
  <CrudManager<CurrencyRow, Values>
    title="نرخ ارز"
    description={
      <>
        نرخ‌های محاسبه‌گر حواله در صفحه خدمات ارزی. کارمزد فعلی {Number(feePercent).toLocaleString('fa-IR')}٪ است و از{' '}
        <Link href="/admins/settings" className="font-bold text-[#094BAF] hover:underline">
          تنظیمات سایت
        </Link>{' '}
        تغییر می‌کند.
      </>
    }
    noun="ارز"
    rows={rows}
    tour="currencies"
    createTour="create-currency"
    rowTour="table-row"
    cellTour={(_row, columnKey) => (columnKey === 'state' ? 'cell-state' : columnKey === '_translations' ? 'cell-translations' : undefined)}
    actionsTour="row-actions"
    columns={[
      {
        key: 'name',
        header: 'ارز',
        cell: (row) => (
          <span className="flex items-center gap-2.5">
            <span className="text-lg">{row.flag}</span>
            <span>
              <span className="block font-bold">{fa(row.name)}</span>
              <span dir="ltr" className="block text-right text-xs text-[#5D6B82]">
                {row.code} · {row.symbol}
              </span>
            </span>
          </span>
        ),
      },
      { key: 'rate', header: 'هر واحد به تومان', cell: (row) => <span className="font-black">{row.rateToToman.toLocaleString('fa-IR')}</span> },
      { key: 'updated', header: 'آخرین به‌روزرسانی', hideOnMobile: true, className: 'whitespace-nowrap text-xs text-[#5D6B82]', cell: (row) => formatDateTime(row.updatedAt) },
      { key: 'state', header: 'وضعیت', cell: (row) => <ActiveBadge active={row.isActive} /> },
    ]}
    emptyValues={() => ({ code: '', name: emptyTranslated(), symbol: '', flag: '', rateToToman: '', isActive: true, sortOrder: String(rows.length + 1) })}
    toValues={(row) => ({
      code: row.code,
      name: toInputs(row.name),
      symbol: row.symbol,
      flag: str(row.flag),
      rateToToman: String(row.rateToToman),
      isActive: row.isActive,
      sortOrder: String(row.sortOrder),
    })}
    save={saveCurrency}
    remove={deleteCurrency}
    deleteMessage={(row) => `ارز «${fa(row.name)}» از محاسبه‌گر حذف شود؟`}
    renderForm={({ values, set, errors }) => (
      <div className="space-y-4">
        <FormGrid>
          <TransTextInput label="نام ارز" required name="name" value={values.name} onChange={(v) => set('name', v)} errors={errors} tour="field-name" />
          <TextInput label="کد ارز" required ltr hint="سه حرف، مثل USD" value={values.code} onChange={(v) => set('code', v)} error={errors.code} tour="field-code" />
          <TextInput label="نماد" required ltr value={values.symbol} onChange={(v) => set('symbol', v)} error={errors.symbol} tour="field-symbol" />
          <TextInput label="پرچم (ایموجی)" value={values.flag} onChange={(v) => set('flag', v)} error={errors.flag} tour="field-flag" />
          <TextInput label="نرخ هر واحد به تومان" required ltr inputMode="decimal" value={values.rateToToman} onChange={(v) => set('rateToToman', v)} error={errors.rateToToman} tour="field-rateToToman" />
          <NumberInput label="ترتیب نمایش" min={0} value={values.sortOrder} onChange={(v) => set('sortOrder', v)} error={errors.sortOrder} tour="field-sortOrder" />
        </FormGrid>
        <Switch label="نمایش در محاسبه‌گر" checked={values.isActive} onChange={(v) => set('isActive', v)} tour="field-isActive" />
      </div>
    )}
  />
);
