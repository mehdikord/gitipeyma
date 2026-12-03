import type { Metadata } from 'next';
import { categoryOptions, groupOptions, nextServiceSortOrder } from '../../../../../modules/services/queries';
import { ServiceEditor } from '../ServiceEditor';

export const metadata: Metadata = { title: 'افزودن خدمت' };

export default async function NewServicePage() {
  const [categories, groups, nextSortOrder] = await Promise.all([categoryOptions(), groupOptions(), nextServiceSortOrder()]);
  return <ServiceEditor service={null} categories={categories} groups={groups} nextSortOrder={nextSortOrder} />;
}
