import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { categoryOptions, getServiceForAdmin, groupOptions } from '../../../../../../modules/services/queries';
import { ServiceEditor } from '../../ServiceEditor';

export const metadata: Metadata = { title: 'ویرایش خدمت' };

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const [service, categories, groups] = await Promise.all([getServiceForAdmin(Number((await params).id)), categoryOptions(), groupOptions()]);
  if (!service) notFound();
  // Keyed by the service and its last save, so the form starts from what is stored
  return <ServiceEditor key={`${service.id}-${service.updatedAt}`} service={service} categories={categories} groups={groups} nextSortOrder={service.sortOrder} />;
}
