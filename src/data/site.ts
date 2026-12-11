/**
 * Zentrale Datenquelle für die gesamte Website.
 * Unternehmensdaten und Leistungsumfang gemäß sozialstationmobil.de.
 */

export const company = {
  name: 'Sozialstation Mobil',
  legalName: 'Sozialstation Mobil GmbH',
  tagline: 'Ambulanter Fachpflegedienst in Berlin-Reinickendorf',
  description:
    'Die Sozialstation Mobil GmbH bietet häusliche Kranken- und Altenpflege in Berlin-Reinickendorf und Pankow. Zum Angebot gehören Grund- und Behandlungspflege, diabetologische Fachpflege, Wundversorgung und betreute Wohngemeinschaften für Menschen mit Demenz.',
  managingDirector: 'Dr. Jan Basche',
  register: 'Amtsgericht Charlottenburg, HRB 61971 B',

  // Kontakt / NAP – muss überall identisch sein
  phone: '030 4169811',
  phoneHref: '+49304169811',
  email: 'info@sozialstationmobil.de',
  fax: '030 4169612',

  address: {
    street: 'Wilhelmsruher Damm 142',
    postalCode: '13439',
    city: 'Berlin',
    district: 'Reinickendorf',
    country: 'DE',
    countryName: 'Deutschland',
  },

  // Öffnungs- bzw. Erreichbarkeitszeiten des Büros
  officeHours: [
    { days: 'Montag – Freitag', time: '08:00 – 16:30 Uhr' },
  ],
  social: {
    facebook: 'https://www.facebook.com/sozialstationmobil',
    instagram: 'https://www.instagram.com/sozialstationmobil/',
  },
} as const;

// Schema.org openingHoursSpecification (Mo–Fr 08:00–16:30 Büro)
export const openingHoursSpec = [
  {
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    opens: '08:00',
    closes: '16:30',
  },
];

/** Versorgungsgebiet – wichtig für lokale SEO ("Pflegedienst + Ortsteil") */
export const serviceAreas = [
  'Reinickendorf',
  'Wittenau',
  'Märkisches Viertel',
  'Waidmannslust',
  'Hermsdorf',
  'Tegel',
  'Frohnau',
  'Lübars',
  'Pankow',
] as const;

/** Haupt-Navigation */
export type NavItem = { label: string; href: string; children?: NavItem[] };

export const nav: NavItem[] = [
  { label: 'Startseite', href: '/' },
  {
    label: 'Leistungen',
    href: '/leistungen/',
    children: [
      { label: 'Behandlungspflege', href: '/leistungen/behandlungspflege/' },
      { label: 'Grundpflege', href: '/leistungen/grundpflege/' },
      { label: 'Diabetologische Fachpflege', href: '/leistungen/diabetologische-fachpflege/' },
      { label: 'Wundmanagement', href: '/leistungen/wundmanagement/' },
      { label: 'Hauswirtschaft', href: '/leistungen/hauswirtschaft/' },
      { label: 'Entlastungsleistungen', href: '/leistungen/entlastungsleistungen/' },
      { label: 'Demenz-Wohngemeinschaft', href: '/leistungen/demenz-wohngemeinschaft/' },
    ],
  },
  {
    label: 'Ratgeber',
    href: '/ratgeber/',
    children: [
      { label: 'Pflegekosten & Pflegegrad', href: '/ratgeber/pflegekosten-pflegegrad/' },
      { label: 'Pflegegrad beantragen', href: '/ratgeber/pflegegrad-beantragen/' },
      { label: 'Verhinderungs- & Kurzzeitpflege', href: '/ratgeber/verhinderungspflege-kurzzeitpflege/' },
      { label: 'Häusliche Krankenpflege', href: '/ratgeber/haeusliche-krankenpflege/' },
      { label: 'Pflege bei Demenz', href: '/ratgeber/pflege-bei-demenz/' },
    ],
  },
  { label: 'Über uns', href: '/ueber-uns/' },
  { label: 'Team', href: '/team/' },
  { label: 'Karriere', href: '/karriere/' },
  { label: 'Kontakt', href: '/kontakt/' },
];

/** Leistungen / Services */
export type Service = {
  slug: string;
  title: string;
  short: string; // Kurzbeschreibung für Karten
  icon: string; // Icon-Key (siehe Icon.astro)
  answer: string; // Direkte Antwort (AEO) – „Was ist …?"
  items: string[];
  highlight?: string;
};

export const services: Service[] = [
  {
    slug: 'behandlungspflege',
    title: 'Behandlungspflege',
    short: 'Medizinische Pflege nach ärztlicher Verordnung.',
    icon: 'stethoscope',
    answer:
      'Wir übernehmen ärztlich verordnete Maßnahmen bei Ihnen zu Hause. Dazu gehören die Gabe von Medikamenten, das Verabreichen von Injektionen und das Anlegen von Kompressionsverbänden.',
    items: [
      'Medikamentengabe und Schmerzversorgung',
      'Injektionen',
      'An- und Ausziehen von Antithrombosestrümpfen',
      'Anlegen von Kompressionsverbänden',
      'Gabe von Augentropfen und Anwendung von Salben',
    ],
  },
  {
    slug: 'grundpflege',
    title: 'Grundpflege',
    short: 'Unterstützung bei der Körperpflege und beim An- und Auskleiden.',
    icon: 'heart-hands',
    answer:
      'Wir helfen bei der täglichen Körperpflege zu Hause und unterstützen Sie beim An- und Auskleiden.',
    items: [
      'Hilfe bei der Körperpflege, auch beim Duschen und Baden',
      'Unterstützung beim An- und Auskleiden',
    ],
  },
  {
    slug: 'diabetologische-fachpflege',
    title: 'Diabetologische Fachpflege',
    short: 'Versorgung durch DDG-zertifizierte Diabetes-Pflegefachkräfte.',
    icon: 'droplet',
    answer:
      'Unsere DDG-zertifizierten Diabetes-Pflegefachkräfte messen den Blutzucker, verabreichen Insulin und versorgen Menschen mit diabetischem Fußsyndrom.',
    items: [
      'Blutzuckermessung',
      'Insulininjektionen',
      'Versorgung bei diabetischem Fußsyndrom',
    ],
  },
  {
    slug: 'wundmanagement',
    title: 'Wundmanagement',
    short: 'Phasengerechte Wundversorgung mit modernen Wundverbänden.',
    icon: 'bandage',
    answer:
      'Wir stimmen die Wundversorgung auf die jeweilige Heilungsphase ab. Zertifizierte Wundmanager (ICW, DGfW) sichern die Qualität der Versorgung.',
    items: [
      'Verbandwechsel mit modernen Wundsystemen',
      'Versorgung von Druckgeschwüren (Dekubitus)',
      'Versorgung bei Ulcus cruris',
    ],
  },
  {
    slug: 'hauswirtschaft',
    title: 'Hauswirtschaftliche Versorgung',
    short: 'Hilfe bei der Wohnungsreinigung, beim Einkauf und im Haushalt.',
    icon: 'home',
    answer:
      'Wir unterstützen Sie bei Aufgaben im Haushalt, von der Wäschepflege bis zur Zubereitung von Mahlzeiten.',
    items: [
      'Wohnungsreinigung',
      'Wäschepflege',
      'Einkauf',
      'Zubereitung von Mahlzeiten',
    ],
  },
  {
    slug: 'entlastungsleistungen',
    title: 'Entlastungsleistungen & Betreuung',
    short: 'Gesellschaft und Begleitung im Alltag zur Entlastung von Angehörigen.',
    icon: 'companion',
    answer:
      'Wenn Ihre Angehörigen eigene Termine haben, leisten wir Ihnen Gesellschaft. Wir begleiten Sie beim Einkaufen und bei Ausflügen oder fahren Sie zum Arzttermin.',
    items: [
      'Gesellschaft und gemeinsame Unternehmungen',
      'Fahrten mit dem Auto zu Arztterminen und Begleitung zu Behördenterminen',
      'Begleitung beim Einkauf',
      'Begleitete Ausflüge, zum Beispiel zum Kurfürstendamm',
      'Hilfe bei der Wohnungsreinigung',
    ],
  },
  {
    slug: 'demenz-wohngemeinschaft',
    title: 'Demenz-Wohngemeinschaft',
    short: 'Familiäre Betreuung für Menschen mit Demenz ab Pflegegrad 4.',
    icon: 'community',
    answer:
      'In den Wohngemeinschaften werden Menschen mit Demenz ab Pflegegrad 4 rund um die Uhr betreut. Angehörige sind jederzeit willkommen.',
    items: [
      'Betreuung in familiärer Atmosphäre',
      'Flexibler Tagesablauf nach individuellen Bedürfnissen',
      'Garten am Haus',
      'Freizeitangebote',
    ],
    highlight: 'Rund-um-die-Uhr-Betreuung',
  },
];

export function getService(slug: string): Service | undefined {
  return services.find((s) => s.slug === slug);
}

/** Merkmale des Pflegedienstes */
export const usps = [
  {
    icon: 'shield',
    title: 'Qualifizierte Pflegekräfte',
    text: 'Unser Team bringt Erfahrung und Fachkenntnisse in der häuslichen Kranken- und Altenpflege mit.',
  },
  {
    icon: 'award',
    title: 'Kontinuierliche Weiterbildung',
    text: 'Unser Team legt Wert auf kontinuierliche Fortbildung in der ambulanten Pflege.',
  },
  {
    icon: 'pin',
    title: 'In Reinickendorf und Pankow',
    text: 'Von unserem Büro in Reinickendorf aus betreuen wir Menschen im Berliner Norden.',
  },
  {
    icon: 'heart',
    title: 'Individuelle Betreuung',
    text: 'Unsere Pflege und Betreuung richten sich nach den Bedürfnissen der Menschen, die wir zu Hause versorgen.',
  },
];

/** Kontakt und Auskunft zu den Leistungen */
export const steps = [
  {
    title: 'Kontakt aufnehmen',
    text: 'Sie erreichen unser Büro montags bis freitags von 08:00 bis 16:30 Uhr.',
  },
  {
    title: 'Leistungen besprechen',
    text: 'Wenden Sie sich an uns, wenn Sie mehr über unsere Pflege- und Betreuungsangebote erfahren möchten.',
  },
];

export type Faq = { question: string; answer: string };

export const faqs: Faq[] = [
  {
    question: 'In welchen Berliner Stadtteilen bietet die Sozialstation Mobil Pflege an?',
    answer: `Unser Versorgungsgebiet umfasst ${serviceAreas.join(', ')}.`,
  },
  {
    question: 'Was ist der Unterschied zwischen Grundpflege und Behandlungspflege?',
    answer:
      'Bei der Grundpflege helfen wir etwa beim Waschen, Baden und Ankleiden. Behandlungspflege umfasst ärztlich verordnete Maßnahmen wie Medikamentengabe, Injektionen und Kompressionsverbände.',
  },
  {
    question: 'Was bietet die Demenz-Wohngemeinschaft?',
    answer:
      'Menschen mit Demenz erhalten ab Pflegegrad 4 rund um die Uhr Betreuung. Die Tagesgestaltung richtet sich nach den individuellen Bedürfnissen. Angehörige sind jederzeit willkommen.',
  },
];

export const homeFaqs: Faq[] = [
  {
    question: 'Wie erreiche ich die Sozialstation Mobil?',
    answer: `Unser Büro ist montags bis freitags von 8:00 bis 16:30 Uhr unter ${company.phone} erreichbar. Per E-Mail erreichen Sie uns unter ${company.email}.`,
  },
  {
    question: 'Wo befindet sich die Sozialstation Mobil?',
    answer: `Unser Büro befindet sich am ${company.address.street}, ${company.address.postalCode} ${company.address.city}.`,
  },
  {
    question: 'Welche Leistungen bietet die Sozialstation Mobil an?',
    answer:
      'Unser Angebot umfasst Grund- und Behandlungspflege, diabetologische Fachpflege, Wundversorgung, Hauswirtschaft, Entlastungsleistungen und Demenz-Wohngemeinschaften.',
  },
];

/** Ratgeber-Artikel (Hub-and-Spoke). Rein informativ – keine Rechts-/Pflegeberatung. */
export type RatgeberArticle = {
  slug: string;
  title: string;
  excerpt: string;
  icon: string;
  relatedServices?: string[]; // Slugs passender Leistungen
};

export const ratgeberArticles: RatgeberArticle[] = [
  {
    slug: 'pflegekosten-pflegegrad',
    title: 'Pflegekosten & Pflegegrad',
    excerpt: 'Was kostet ambulante Pflege, wer zahlt was – und welche Leistungen stehen Ihnen je Pflegegrad zu?',
    icon: 'euro',
    relatedServices: ['grundpflege', 'behandlungspflege'],
  },
  {
    slug: 'pflegegrad-beantragen',
    title: 'Pflegegrad beantragen',
    excerpt: 'Schritt für Schritt zum Pflegegrad: Antrag, Begutachtung durch den Medizinischen Dienst und hilfreiche Tipps.',
    icon: 'clipboard',
    relatedServices: ['grundpflege'],
  },
  {
    slug: 'verhinderungspflege-kurzzeitpflege',
    title: 'Verhinderungs- & Kurzzeitpflege',
    excerpt: 'Wenn pflegende Angehörige eine Auszeit brauchen: Voraussetzungen und Leistungen im Überblick.',
    icon: 'calendar',
    relatedServices: ['entlastungsleistungen', 'grundpflege'],
  },
  {
    slug: 'haeusliche-krankenpflege',
    title: 'Häusliche Krankenpflege (SGB V)',
    excerpt: 'Ärztlich verordnete Behandlungspflege zu Hause: Was sie umfasst, wie die Verordnung läuft und wer zahlt.',
    icon: 'stethoscope',
    relatedServices: ['behandlungspflege', 'wundmanagement', 'diabetologische-fachpflege'],
  },
  {
    slug: 'pflege-bei-demenz',
    title: 'Pflege bei Demenz',
    excerpt: 'Menschen mit Demenz zu Hause begleiten: Unterstützungsangebote, Entlastung für Angehörige und praktische Tipps.',
    icon: 'heart',
    relatedServices: ['demenz-wohngemeinschaft', 'entlastungsleistungen'],
  },
];

export function getRatgeberArticle(slug: string): RatgeberArticle | undefined {
  return ratgeberArticles.find((a) => a.slug === slug);
}

/** Auf der Unternehmenswebsite veröffentlichte Fachqualifikationen */
export type TrustSignal = { icon: string; title: string; text: string; confirmed: boolean; href?: string };

export const trustSignals: TrustSignal[] = [
  {
    icon: 'droplet',
    title: 'Diabetes-Fachpflege (DDG)',
    text: 'Diabetologische Versorgung durch DDG-zertifizierte Pflegefachkräfte.',
    confirmed: true,
  },
  {
    icon: 'bandage',
    title: 'Wundmanagement (ICW, DGfW)',
    text: 'Zertifizierte Wundmanager sichern die Qualität der Wundversorgung.',
    confirmed: true,
  },
];

/** Standardisierte SEO-Defaults */
export const seoDefaults = {
  siteName: 'Sozialstation Mobil GmbH',
  defaultTitle: 'Sozialstation Mobil – Ambulanter Pflegedienst Berlin-Reinickendorf',
  titleTemplate: '%s | Sozialstation Mobil Berlin',
  defaultDescription:
    'Ambulanter Fachpflegedienst in Berlin-Reinickendorf: Grund- & Behandlungspflege, Diabetes-Fachpflege, Wundmanagement, Betreuung und Demenz-WG. Bürozeiten: Montag bis Freitag, 08:00 bis 16:30 Uhr.',
  locale: 'de_DE',
  themeColor: '#E91E63',
} as const;
