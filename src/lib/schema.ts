/**
 * JSON-LD Schema-Generatoren (schema.org).
 * Verknüpft die Unternehmensdaten mit den sichtbaren Seiten und Leistungen.
 */
import { company, services, openingHoursSpec, serviceAreas, faqs, seoDefaults, type Faq } from '../data/site';

const SITE = import.meta.env.SITE.replace(/\/$/, '');
export const ORG_ID = `${SITE}/#organization`;
const PERSON_ID = `${SITE}/#person-jan-basche`;
const WEBSITE_ID = `${SITE}/#website`;

/** Zentrale Unternehmens-Entität (MedicalBusiness / LocalBusiness) */
export function organizationSchema() {
  return {
    '@type': ['MedicalBusiness', 'LocalBusiness'],
    '@id': ORG_ID,
    name: company.legalName,
    alternateName: company.name,
    description: company.description,
    url: `${SITE}/`,
    logo: `${SITE}/favicon.svg`,
    image: `${SITE}/og-default.png`,
    telephone: company.phoneHref,
    faxNumber: company.fax,
    email: company.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: company.address.street,
      postalCode: company.address.postalCode,
      addressLocality: company.address.city,
      addressRegion: 'Berlin',
      addressCountry: company.address.country,
    },
    openingHoursSpecification: openingHoursSpec.map((s) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: s.days,
      opens: s.opens,
      closes: s.closes,
    })),
    areaServed: serviceAreas.map((a) => ({ '@type': 'AdministrativeArea', name: a })),
    sameAs: ['https://sozialstationmobil.de/', company.social.facebook, company.social.instagram],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Pflege- und Betreuungsleistungen',
      itemListElement: services.map((service) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          '@id': `${SITE}/#service-${service.slug}`,
          name: service.title,
          url: `${SITE}/leistungen/${service.slug}/`,
          provider: { '@id': ORG_ID },
        },
      })),
    },
  };
}

/** Geschäftsführer als eigenständige Person-Entität. */
function personSchema() {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: company.managingDirector,
    honorificPrefix: 'Dr.',
    jobTitle: 'Geschäftsführer',
    worksFor: { '@id': ORG_ID },
  };
}

export function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${SITE}/`,
    name: seoDefaults.siteName,
    inLanguage: 'de-DE',
    publisher: { '@id': ORG_ID },
  };
}

/** WebPage-Knoten für die einzelnen Seiten */
export function webPageSchema(opts: { url: string; name: string; description: string }) {
  return {
    '@type': 'WebPage',
    '@id': `${opts.url}#webpage`,
    url: opts.url,
    name: opts.name,
    description: opts.description,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORG_ID },
    inLanguage: 'de-DE',
    primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}/og-default.png` },
  };
}

/** Einzelne Leistung als Service-Schema */
export function serviceSchema(opts: {
  slug: string;
  name: string;
  description: string;
  url: string;
}) {
  return {
    '@type': 'Service',
    '@id': `${SITE}/#service-${opts.slug}`,
    name: opts.name,
    description: opts.description,
    url: opts.url,
    serviceType: opts.name,
    provider: { '@id': ORG_ID },
    areaServed: serviceAreas.map((a) => ({ '@type': 'AdministrativeArea', name: a })),
    availableChannel: {
      '@type': 'ServiceChannel',
      servicePhone: { '@type': 'ContactPoint', telephone: company.phoneHref },
      serviceUrl: `${SITE}/kontakt/`,
    },
  };
}

/** Ratgeber-Artikel als Article-Schema */
export function articleSchema(opts: { headline: string; description: string; url: string }) {
  return {
    '@type': 'Article',
    headline: opts.headline,
    description: opts.description,
    image: `${SITE}/og-default.png`,
    mainEntityOfPage: { '@id': `${opts.url}#webpage` },
    inLanguage: 'de-DE',
    publisher: { '@id': ORG_ID },
    about: { '@id': ORG_ID },
  };
}

/** Breadcrumb-Navigation */
export function breadcrumbSchema(items: { name: string; href: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.href.startsWith('http') ? item.href : `${SITE}${item.href}`,
    })),
  };
}

/** Strukturierte Frage-Antwort-Paare aus der sichtbaren FAQ. */
export function faqSchema(items: Faq[] = faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };
}

/** Baut den finalen @graph aus den Site-weiten + seitenspezifischen Knoten */
export function buildGraph(extra: object[] = []) {
  return {
    '@context': 'https://schema.org',
    '@graph': [websiteSchema(), organizationSchema(), personSchema(), ...extra],
  };
}
