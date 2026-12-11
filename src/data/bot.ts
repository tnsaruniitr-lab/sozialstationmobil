/**
 * Inhalte für den deterministischen Assistenten (DE/EN).
 * Bewusst regelbasiert: keine KI, keine externen Requests, keine Halluzinationen.
 * Antworten stammen ausschließlich aus geprüften Inhalten der Website.
 */
import { company, services } from './site';

export type BotLang = 'de' | 'en';
type BL = { de: string; en: string };

/** Oberflächen-Texte */
export const botUI = {
  launcher: { de: 'Fragen? Wir helfen', en: 'Questions? We help' },
  title: { de: 'Sozialstation Mobil', en: 'Sozialstation Mobil' },
  subtitle: { de: 'Digitaler Assistent', en: 'Digital assistant' },
  online: { de: 'Mo–Fr, 08:00–16:30 Uhr', en: 'Mon–Fri, 8 am–4:30 pm' },
  greeting: {
    de: 'Hallo! 👋 Schön, dass Sie da sind. Wobei dürfen wir Sie unterstützen?',
    en: 'Hello! 👋 Good to have you here. How can we help you today?',
  },
  optService: { de: 'Leistungen & Kontakt', en: 'Services & contact' },
  optFaq: { de: 'Häufige Fragen', en: 'Common questions' },
  optCall: { de: 'Telefonnummer', en: 'Phone number' },
  askService: {
    de: 'Für welche Leistung interessieren Sie sich?',
    en: 'Which service are you interested in?',
  },
  otherService: { de: 'Allgemeine Anfrage', en: 'General enquiry' },
  faqIntro: {
    de: 'Wählen Sie eine Frage – oder schreiben Sie uns einfach Ihre Frage.',
    en: 'Pick a question – or just type your own.',
  },
  askContact: {
    de: 'Hier können Sie eine Rückrufanfrage vorbereiten. Ihre Angaben erscheinen in einem E-Mail-Entwurf, den Sie selbst absenden.',
    en: 'You can prepare a callback request here. Your details will appear in an email draft for you to send.',
  },
  nameLabel: { de: 'Ihr Name', en: 'Your name' },
  contactLabel: { de: 'Telefon oder E-Mail', en: 'Phone or email' },
  timeLabel: { de: 'Wunschzeit für den Rückruf (optional)', en: 'Preferred callback time (optional)' },
  timePlaceholder: { de: 'z. B. heute ab 15 Uhr', en: 'e.g. today after 3 pm' },
  consent: {
    de: 'Ich bin mit der Verarbeitung meiner Angaben zur Bearbeitung der Anfrage einverstanden.',
    en: 'I consent to my details being processed to handle my request.',
  },
  privacyLink: { de: 'Datenschutz', en: 'Privacy policy' },
  noHealthData: {
    de: 'Bitte keine sensiblen Gesundheitsdaten eingeben.',
    en: 'Please don’t enter sensitive health data.',
  },
  send: { de: 'E-Mail-Entwurf öffnen', en: 'Open email draft' },
  thanks: {
    de: 'Prüfen Sie den Entwurf in Ihrem E-Mail-Programm und senden Sie die Nachricht dort ab.',
    en: 'Review the draft in your email app and send the message from there.',
  },
  thanksHint: {
    de: 'Falls sich Ihr E-Mail-Programm nicht öffnet, rufen Sie uns gerne direkt an.',
    en: 'If your email app didn’t open, feel free to call us directly.',
  },
  fallback: {
    de: 'Bei Fragen helfen wir Ihnen telefonisch weiter. Sie können auch eine Rückrufanfrage per E-Mail vorbereiten.',
    en: 'For this question, you can call us or prepare a callback request by email.',
  },
  yesCallback: { de: 'Rückruf anfragen', en: 'Request a callback' },
  moreQuestion: { de: 'Weitere Frage', en: 'Another question' },
  toStart: { de: 'Zum Anfang', en: 'Back to start' },
  requestCallback: { de: 'Rückruf anfragen', en: 'Request a callback' },
  inputPlaceholder: { de: 'Nachricht schreiben …', en: 'Type a message …' },
  consentRequired: {
    de: 'Bitte stimmen Sie der Verarbeitung zu, damit wir Sie kontaktieren dürfen.',
    en: 'Please consent to processing so we may contact you.',
  },
  contactRequired: {
    de: 'Bitte geben Sie eine Telefonnummer oder E-Mail-Adresse an.',
    en: 'Please enter a phone number or email.',
  },
  serviceChosen: {
    de: 'Sehr gerne – Thema:',
    en: 'Great choice – topic:',
  },
} as const;

export function t(key: keyof typeof botUI, lang: BotLang): string {
  return botUI[key][lang];
}

/** Zweisprachige Kurz-Labels der Leistungen (für die Auswahl-Bubbles) */
export const botServiceLabels: Record<string, BL> = {
  behandlungspflege: { de: 'Behandlungspflege', en: 'Medical (treatment) care' },
  grundpflege: { de: 'Grundpflege', en: 'Basic / personal care' },
  'diabetologische-fachpflege': { de: 'Diabetes-Fachpflege', en: 'Diabetes specialist care' },
  wundmanagement: { de: 'Wundmanagement', en: 'Wound management' },
  hauswirtschaft: { de: 'Hauswirtschaft', en: 'Household help' },
  entlastungsleistungen: { de: 'Entlastung & Betreuung', en: 'Respite & companionship' },
  'demenz-wohngemeinschaft': { de: 'Demenz-Wohngemeinschaft', en: 'Dementia shared living' },
};

export const botServices = services.map((s) => ({
  slug: s.slug,
  label: botServiceLabels[s.slug] ?? { de: s.title, en: s.title },
  url: `/leistungen/${s.slug}/`,
}));

/** Kuratierte, geprüfte FAQ – kurz und chat-gerecht. Mit Keyword-Sets (DE/EN). */
export type BotFaq = {
  id: string;
  chip: BL; // Text auf der Bubble
  keywords: string[]; // DE + EN, kleingeschrieben
  answer: BL;
};

export const botFaqs: BotFaq[] = [
  {
    id: 'kosten',
    chip: { de: 'Was kostet die Pflege?', en: 'What does care cost?' },
    keywords: ['kosten', 'kostet', 'preis', 'preise', 'zahlen', 'bezahlen', 'geld', 'teuer', 'eigenanteil', 'cost', 'costs', 'price', 'pay', 'expensive', 'how much'],
    answer: {
      de: 'Bitte wenden Sie sich bei Fragen zu den Kosten einer bestimmten Leistung direkt an unser Büro.',
      en: 'Please contact our office if you have questions about the cost of a particular service.',
    },
  },
  {
    id: 'pflegegrad',
    chip: { de: 'Pflegegrad beantragen', en: 'Applying for a care level' },
    keywords: ['pflegegrad', 'pflegestufe', 'beantragen', 'antrag', 'einstufung', 'begutachtung', 'care level', 'care grade', 'apply', 'assessment'],
    answer: {
      de: 'Bitte wenden Sie sich mit Fragen zum Pflegegrad und zur Antragstellung an Ihre Pflegekasse.',
      en: 'Please contact your long-term care insurance fund with questions about care levels and how to apply.',
    },
  },
  {
    id: 'gebiet',
    chip: { de: 'Pflege in meinem Ortsteil?', en: 'Do you cover my area?' },
    keywords: ['gebiet', 'ort', 'wohnort', 'adresse', 'reinickendorf', 'wittenau', 'tegel', 'frohnau', 'hermsdorf', 'pankow', 'märkisches', 'wo', 'area', 'where', 'district', 'cover', 'location'],
    answer: {
      de: 'Wir betreuen Menschen in Reinickendorf und Pankow, unter anderem in Wittenau, im Märkischen Viertel, in Waidmannslust, Hermsdorf, Tegel, Frohnau und Lübars.',
      en: 'We provide care in Reinickendorf and Pankow, including Wittenau, Märkisches Viertel, Waidmannslust, Hermsdorf, Tegel, Frohnau and Lübars.',
    },
  },
  {
    id: 'start',
    chip: { de: 'Wie schnell geht es los?', en: 'How quickly can you start?' },
    keywords: ['schnell', 'wann', 'beginnen', 'starten', 'sofort', 'dringend', 'kurzfristig', 'how fast', 'how quickly', 'start', 'begin', 'urgent', 'soon'],
    answer: {
      de: `Bitte fragen Sie unser Büro unter ${company.phone}, wann die Versorgung beginnen kann.`,
      en: `Please call our office on ${company.phone} to ask when care could begin.`,
    },
  },
  {
    id: 'wochenende',
    chip: { de: 'Auch am Wochenende?', en: 'Weekends too?' },
    keywords: ['wochenende', 'feiertag', 'feiertage', 'nachts', 'nacht', 'sonntag', 'samstag', '24', 'rund um die uhr', 'weekend', 'holiday', 'night', 'sunday', 'around the clock'],
    answer: {
      de: 'Unser Büro ist montags bis freitags von 08:00 bis 16:30 Uhr erreichbar. In den Demenz-Wohngemeinschaften bieten wir ab Pflegegrad 4 Betreuung rund um die Uhr.',
      en: 'You can reach our office by phone Monday to Friday, 8 am to 4:30 pm. Our dementia shared living communities provide round-the-clock care from care level 4.',
    },
  },
  {
    id: 'wechsel',
    chip: { de: 'Pflegedienst wechseln', en: 'Switching providers' },
    keywords: ['wechseln', 'wechsel', 'anderer dienst', 'frei wählen', 'wahl', 'kündigen', 'switch', 'change provider', 'choose', 'free choice'],
    answer: {
      de: 'Wenn Sie einen Wechsel in Betracht ziehen, können Sie sich bei unserem Büro über unsere Pflegeangebote informieren.',
      en: 'If you are considering switching providers, contact our office to learn about the care we offer.',
    },
  },
];

/** Intent-Keywords, die direkt in einen Ablauf führen (nicht in eine FAQ-Antwort) */
export const intentKeywords = {
  services: ['leistung', 'leistungen', 'service', 'services', 'angebot', 'pflege', 'hilfe', 'care', 'help', 'offer'],
  callback: ['rückruf', 'anrufen', 'rufen sie', 'kontakt', 'termin', 'beraten', 'beratung', 'callback', 'call me', 'contact', 'appointment', 'consult'],
};
