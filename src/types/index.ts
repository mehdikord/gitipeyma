// The shapes the public site renders. They are built from the database in src/modules/site/queries.ts
// and are plain, serializable objects, so they pass from server pages into client components as-is.
// Text in them is already in the page's language.

import type { Settings } from '../modules/settings/definitions';

export interface ServiceItem {
  id: number;
  slug: string;
  title: string;
  shortTitle: string;
  // The category's slug, e.g. "cargo".
  category: string;
  categoryLabel: string;
  eyebrow: string | null;
  // Short text for cards, menus and search results: the one written in the panel, or the start of the page's text.
  summary: string;
  // The short text only when it was written in the panel, for under the page title.
  lead: string | null;
  features: string[];
  steps: { title: string; description: string }[];
  faqs: { question: string; answer: string }[];
  image: string | null;
  icon: string | null;
  badge: string | null;
  highlight: boolean;
  // The cargo insurance section (as on the home page) shows under the service page's text.
  showInsurance: boolean;
  // The service's own WhatsApp number; when set, the service page shows a WhatsApp button.
  whatsappNumber: string | null;
}

/** A service with its page's body: HTML from the panel's editor, cleaned and ready to show. */
export interface ServiceDetail extends ServiceItem {
  html: string;
}

export interface ServiceCategoryItem {
  id: number;
  slug: string;
  title: string;
}

export type Tone = 'teal' | 'gold';

// What the visitor came to do, with the services under it in order.
export interface ServiceGroupItem {
  id: number;
  title: string;
  tone: Tone;
  slugs: string[];
}

export interface TestimonialItem {
  id: number;
  clientName: string;
  serviceUsed: string;
  routeOrContext: string;
  comment: string;
  year: string;
  rating: number;
  category?: string;
  categoryLabel?: string;
  verifiedCode?: string;
  outcomeHeadline?: string;
  originDestination?: string;
  satisfactionScore: string;
  milestones: { title: string; desc: string }[];
}

export interface MetricItem {
  id: number;
  value: string;
  label: string;
  subtext: string;
  trend: string;
}

export interface TeamMember {
  id: number;
  name: string;
  role: string;
  specialty: string;
  department: string;
  image: string | null;
}

export interface Office {
  id: number;
  // Short name ("Istanbul") and what the office does ("Turkey head office").
  name: string;
  role: string;
  country: string;
  address: string;
  phones: string[];
  email: string | null;
  workingHours: string;
  // The same hours as workingHours in a form the live status can compute with.
  schedule: { timeZone: string; openHour: number; closeHour: number; closedWeekdays: number[] };
  // [longitude, latitude], for the maps.
  at: readonly [number, number];
}

export interface SocialLink {
  id: number;
  platform: string;
  label: string;
  url: string;
  iconName: string;
}

export interface CurrencyRate {
  code: string;
  name: string;
  symbol: string;
  rateToToman: number;
  flag: string;
}

// What every public page needs: the header, the footer and the contact details.
export interface SiteData {
  settings: Settings;
  offices: Office[];
  socials: SocialLink[];
  serviceLinks: { slug: string; shortTitle: string }[];
  /** The first services in display order, for the header's services menu. */
  serviceMenu: ServiceMenuItem[];
  /** How many active services there are in all. */
  serviceCount: number;
}

export interface ServiceMenuItem {
  slug: string;
  title: string;
  summary: string;
  icon: string | null;
}
