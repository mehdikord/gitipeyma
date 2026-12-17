import 'server-only';
import { db } from '../../lib/db';
import { requireRoot } from '../../lib/auth/currentAdmin';
import { param } from '../../lib/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { asTranslated, fa, Translated } from '../../i18n/translated';
import { textSearch } from '../../lib/search';
import { serviceBodyHtml } from './content';
import { serviceLanguages } from './languages';
import type { Locale } from '../../i18n/config';

const ordered = [{ sortOrder: 'asc' as const }, { id: 'asc' as const }];

// A row of the services list
export type ServiceAdminRow = {
  id: number;
  shortTitle: Translated;
  slug: string;
  icon: string | null;
  categoryTitle: string;
  groupTitle: string | null;
  isActive: boolean;
  activeLanguages: Locale[];
  showInsurance: boolean;
  whatsappNumber: string | null;
  sortOrder: number;
  requestCount: number;
  pendingCount: number;
  formFieldCount: number;
  // What the translations column checks
  translations: { title: Translated; shortTitle: Translated; content: Translated };
};

export async function listServicesForAdmin(params: Record<string, string | string[] | undefined>): Promise<ServiceAdminRow[]> {
  await requireRoot();
  const q = param(params, 'q');
  const category = Number(param(params, 'category'));
  const state = param(params, 'state');
  const where: Prisma.ServiceWhereInput = {
    serviceCategoryId: category > 0 ? category : undefined,
    isActive: state === 'active' ? true : state === 'inactive' ? false : undefined,
    OR: q ? [...textSearch('title', q), ...textSearch('shortTitle', q), { slug: { contains: q } }] : undefined,
  };

  const [services, pending] = await Promise.all([
    db.service.findMany({
      where,
      orderBy: ordered,
      select: {
        id: true,
        title: true,
        shortTitle: true,
        slug: true,
        icon: true,
        description: true,
        content: true,
        isActive: true,
        activeLanguages: true,
        showInsurance: true,
        whatsappNumber: true,
        sortOrder: true,
        category: { select: { title: true } },
        group: { select: { title: true } },
        _count: { select: { requests: true, formFields: true } },
      },
    }),
    db.serviceRequest.groupBy({ by: ['serviceId'], where: { status: 'pending' }, _count: { _all: true } }),
  ]);
  const pendingBy = new Map(pending.map((row) => [Number(row.serviceId), row._count._all]));

  return services.map((service) => ({
    id: Number(service.id),
    shortTitle: asTranslated(service.shortTitle),
    slug: service.slug,
    icon: service.icon,
    categoryTitle: fa(service.category.title),
    groupTitle: service.group ? fa(service.group.title) : null,
    isActive: service.isActive,
    activeLanguages: serviceLanguages(service.activeLanguages),
    showInsurance: service.showInsurance,
    whatsappNumber: service.whatsappNumber,
    sortOrder: service.sortOrder,
    requestCount: service._count.requests,
    pendingCount: pendingBy.get(Number(service.id)) ?? 0,
    formFieldCount: service._count.formFields,
    translations: { title: asTranslated(service.title), shortTitle: asTranslated(service.shortTitle), content: serviceBodyHtml(service.description, service.content) },
  }));
}

// Everything the edit page shows of one service
export type ServiceForEdit = {
  id: number;
  title: Translated;
  shortTitle: Translated;
  slug: string;
  serviceCategoryId: number;
  serviceGroupId: number | null;
  categoryLabel: Translated;
  eyebrow: Translated;
  badge: Translated;
  icon: string | null;
  image: string | null;
  summary: Translated;
  // HTML per language; a service from before the editor gets its old text converted (see content.ts)
  content: Translated;
  isActive: boolean;
  activeLanguages: Locale[];
  isHighlighted: boolean;
  showInsurance: boolean;
  whatsappNumber: string | null;
  sortOrder: number;
  features: { title: Translated }[];
  steps: { title: Translated; description: Translated }[];
  faqs: { question: Translated; answer: Translated }[];
  requestCount: number;
  formFieldCount: number;
  createdAt: string;
  updatedAt: string;
};

export async function getServiceForAdmin(id: number): Promise<ServiceForEdit | null> {
  await requireRoot();
  if (!Number.isInteger(id) || id <= 0) return null;
  const service = await db.service.findUnique({
    where: { id },
    include: {
      features: { orderBy: ordered },
      steps: { orderBy: ordered },
      faqs: { orderBy: ordered },
      _count: { select: { requests: true, formFields: true } },
    },
  });
  if (!service) return null;
  return {
    id: Number(service.id),
    title: asTranslated(service.title),
    shortTitle: asTranslated(service.shortTitle),
    slug: service.slug,
    serviceCategoryId: Number(service.serviceCategoryId),
    serviceGroupId: service.serviceGroupId === null ? null : Number(service.serviceGroupId),
    categoryLabel: asTranslated(service.categoryLabel),
    eyebrow: asTranslated(service.eyebrow),
    badge: asTranslated(service.badge),
    icon: service.icon,
    image: service.image,
    summary: asTranslated(service.summary),
    content: serviceBodyHtml(service.description, service.content),
    isActive: service.isActive,
    activeLanguages: serviceLanguages(service.activeLanguages),
    isHighlighted: service.isHighlighted,
    showInsurance: service.showInsurance,
    whatsappNumber: service.whatsappNumber,
    sortOrder: service.sortOrder,
    features: service.features.map((feature) => ({ title: asTranslated(feature.title) })),
    steps: service.steps.map((step) => ({ title: asTranslated(step.title), description: asTranslated(step.description) })),
    faqs: service.faqs.map((faq) => ({ question: asTranslated(faq.question), answer: asTranslated(faq.answer) })),
    requestCount: service._count.requests,
    formFieldCount: service._count.formFields,
    createdAt: service.createdAt.toISOString(),
    updatedAt: service.updatedAt.toISOString(),
  };
}

/** Where a new service goes in the display order: after the last one. */
export async function nextServiceSortOrder() {
  await requireRoot();
  const last = await db.service.aggregate({ _max: { sortOrder: true } });
  return (last._max.sortOrder ?? 0) + 1;
}

export async function categoryOptions() {
  await requireRoot();
  const categories = await db.serviceCategory.findMany({ orderBy: ordered, select: { id: true, title: true } });
  return categories.map((category) => ({ value: String(category.id), label: fa(category.title) }));
}

export async function groupOptions() {
  await requireRoot();
  const groups = await db.serviceGroup.findMany({ orderBy: ordered, select: { id: true, title: true } });
  return groups.map((group) => ({ value: String(group.id), label: fa(group.title) }));
}
