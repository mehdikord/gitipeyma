'use server';

import { db } from '../../lib/db';
import { adminAction, FormError, idSchema } from '../../lib/actions';
import { ServiceInput, serviceSchema } from './schema';
import { isBlankHtml, sanitizeArticleHtml } from '../articles/html';
import type { Translated } from '../../i18n/translated';
import { z } from 'zod';

const withSortOrder = <T>(items: T[]) => items.map((item, index) => ({ ...item, sortOrder: index + 1 }));

/**
 * Creates (id null) or updates a service; its features, steps and FAQs are replaced as given.
 * Returns the service's id, so a new one can open for editing.
 */
export async function saveService(id: number | null, input: ServiceInput) {
  return adminAction(serviceSchema, input, async ({ features, steps, faqs, content, ...fields }) => {
    const taken = await db.service.findFirst({ where: { slug: fields.slug, NOT: id ? { id } : undefined }, select: { id: true } });
    if (taken) throw new FormError('این نامک برای خدمت دیگری استفاده شده است.', { slug: 'این نامک تکراری است.' });
    if (id && !(await db.service.findUnique({ where: { id }, select: { id: true } }))) throw new FormError('این خدمت پیدا نشد؛ شاید قبلاً حذف شده باشد.');

    // Only what the editor can make is kept; a language whose body is empty is dropped
    const body: Translated = {};
    for (const [locale, html] of Object.entries(content) as [keyof Translated, string][]) {
      const clean = sanitizeArticleHtml(html);
      if (!isBlankHtml(clean)) body[locale] = clean;
    }
    // The old introduction field is part of the body now (see content.ts), so it is cleared
    const data = { ...fields, content: body, description: {} };

    const saved = await db.$transaction(async (tx) => {
      const service = id ? await tx.service.update({ where: { id }, data }) : await tx.service.create({ data });
      if (id) {
        await Promise.all([
          tx.serviceFeature.deleteMany({ where: { serviceId: service.id } }),
          tx.serviceStep.deleteMany({ where: { serviceId: service.id } }),
          tx.serviceFaq.deleteMany({ where: { serviceId: service.id } }),
        ]);
      }
      const serviceId = service.id;
      await tx.serviceFeature.createMany({ data: withSortOrder(features).map((row) => ({ ...row, serviceId })) });
      await tx.serviceStep.createMany({ data: withSortOrder(steps).map((row) => ({ ...row, serviceId })) });
      await tx.serviceFaq.createMany({ data: withSortOrder(faqs).map((row) => ({ ...row, serviceId })) });
      return service;
    });
    return { ok: true, message: id ? 'تغییرات خدمت ذخیره شد.' : 'خدمت اضافه شد.', data: { id: Number(saved.id), slug: saved.slug } };
  });
}

export async function setServiceActive(id: number, isActive: boolean) {
  return adminAction(z.object({ id: z.number().int().positive(), isActive: z.boolean() }), { id, isActive }, async (data) => {
    await db.service.update({ where: { id: data.id }, data: { isActive: data.isActive } });
    return { ok: true, message: data.isActive ? 'خدمت فعال شد.' : 'خدمت غیرفعال شد و دیگر در سایت نمایش داده نمی‌شود.' };
  });
}

export async function deleteService(id: number) {
  return adminAction(idSchema, { id }, async (data) => {
    const requests = await db.serviceRequest.count({ where: { serviceId: data.id } });
    if (requests > 0) {
      throw new FormError(`این خدمت ${requests.toLocaleString('fa-IR')} درخواست ثبت‌شده دارد و حذف نمی‌شود تا درخواست‌ها از دست نروند. به جای حذف، آن را غیرفعال کنید.`);
    }
    await db.service.delete({ where: { id: data.id } });
    return { ok: true, message: 'خدمت حذف شد.' };
  });
}

/**
 * Moves a service one place up or down in the display order (the order of the site's lists, the
 * header menu and the services page), swapping it with its neighbour. Every service is renumbered
 * 1, 2, 3... on the way, so equal or skipped numbers set by hand are straightened out too.
 */
export async function moveService(id: number, direction: 'up' | 'down') {
  return adminAction(z.object({ id: z.number().int().positive(), direction: z.enum(['up', 'down']) }), { id, direction }, async (data) => {
    await db.$transaction(async (tx) => {
      const services = await tx.service.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: { id: true, sortOrder: true } });
      const index = services.findIndex((service) => Number(service.id) === data.id);
      if (index === -1) throw new FormError('خدمت پیدا نشد.');
      const target = data.direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= services.length) {
        throw new FormError(data.direction === 'up' ? 'این خدمت همین حالا اولین خدمت است.' : 'این خدمت همین حالا آخرین خدمت است.');
      }
      [services[index], services[target]] = [services[target], services[index]];
      await Promise.all(
        services.map((service, position) =>
          service.sortOrder === position + 1 ? null : tx.service.update({ where: { id: service.id }, data: { sortOrder: position + 1 } }),
        ),
      );
    });
    return { ok: true, message: 'ترتیب نمایش خدمت تغییر کرد.' };
  });
}
