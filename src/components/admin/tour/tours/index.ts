import { dashboardTour } from './dashboard';
import { requestsServiceTour } from './requestsService';
import { requestsConsultationTour } from './requestsConsultation';
import { requestsContactTour } from './requestsContact';
import { servicesTour } from './services';
import { servicesNewTour } from './servicesNew';
import { serviceCategoriesTour } from './serviceCategories';
import { serviceGroupsTour } from './serviceGroups';
import { articlesTour } from './articles';
import { articlesNewTour } from './articlesNew';
import { articleCategoriesTour } from './articleCategories';
import { tagsTour } from './tags';
import { testimonialsTour } from './testimonials';
import { metricsTour } from './metrics';
import { trustQuotesTour } from './trustQuotes';
import { teamMembersTour } from './teamMembers';
import { officesTour } from './offices';
import { socialLinksTour } from './socialLinks';
import { currenciesTour } from './currencies';
import { settingsTour } from './settings';
import { profileTour } from './profile';
import { adminsTour } from './admins';

import type { TourStep } from '../engine';

/** Every tour in the panel, keyed by section. The button is rendered with one of these ids. */
export const TOURS = {
  dashboard: dashboardTour,
  requestsService: requestsServiceTour,
  requestsConsultation: requestsConsultationTour,
  requestsContact: requestsContactTour,
  services: servicesTour,
  servicesNew: servicesNewTour,
  serviceCategories: serviceCategoriesTour,
  serviceGroups: serviceGroupsTour,
  articles: articlesTour,
  articlesNew: articlesNewTour,
  articleCategories: articleCategoriesTour,
  tags: tagsTour,
  testimonials: testimonialsTour,
  metrics: metricsTour,
  trustQuotes: trustQuotesTour,
  teamMembers: teamMembersTour,
  offices: officesTour,
  socialLinks: socialLinksTour,
  currencies: currenciesTour,
  settings: settingsTour,
  profile: profileTour,
  admins: adminsTour,
} satisfies Record<string, TourStep[]>;

export type TourId = keyof typeof TOURS;
