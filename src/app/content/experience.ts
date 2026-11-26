import type { Localized } from '../i18n/lang';

export interface Badge {
  readonly value: string;
  readonly label: Localized;
}

export interface Job {
  readonly id: string;
  readonly company: string;
  readonly period: Localized;
  readonly role: Localized;
  /** `null` while the real outcome line is still a TODO. */
  readonly summary: Localized | null;
  /** Optional bullet points under the summary: what was built and what the role covered. */
  readonly highlights?: readonly Localized[];
  readonly badges?: readonly Badge[];
  /** Main technologies, taken from the CV's "Technologies" line for this job. */
  readonly stack?: readonly string[];
  readonly current?: boolean;
}

export const todoSummary: Localized = {
  en: 'One-line outcome to add.',
  fr: 'Résultat en une ligne à ajouter.',
};

// Source: CV (EN + FR versions in public/cv/). Kept to one short line per job on the home page;
// the details live in the case studies.
export const experience: readonly Job[] = [
  {
    id: 'matys',
    company: 'Matys by Cegid',
    period: { en: 'Sep 2024 — now', fr: 'Sept. 2024 — aujourd’hui' },
    role: {
      en: 'Software engineer (front-end / Angular) · Hubbix accounting SaaS',
      fr: 'Ingénieur logiciel (front-end / Angular) · SaaS de comptabilité Hubbix',
    },
    summary: {
      en: 'Accounting and invoicing modules of a SaaS used by 30,000+ users: invoices (OCR, Factur-X) and onboarding to certified e-invoicing platforms.',
      fr: 'Modules de comptabilité et de facturation d’un SaaS utilisé par plus de 30 000 utilisateurs : factures (OCR, Factur-X) et onboarding vers les plateformes de facturation électronique agréées.',
    },
    badges: [{ value: '30,000+', label: { en: 'users', fr: 'utilisateurs' } }],
    stack: ['Angular 17', 'Nx', 'Signals', 'NgRx', 'RxJS', 'Azure DevOps'],
    current: true,
  },
  {
    id: 'sanford',
    company: 'Sanford Federal',
    period: { en: 'Dec 2022 — Aug 2024', fr: 'Déc. 2022 — Août 2024' },
    role: {
      en: 'Full-stack developer (MEAN) · ERP / CRM for U.S. government contracting',
      fr: 'Développeur full-stack (MEAN) · ERP / CRM pour la sous-traitance gouvernementale américaine',
    },
    summary: {
      en: 'An ERP/CRM covering the federal contract lifecycle, from opportunities to contracts and finance. Automation saves 30+ hours of manual work per week.',
      fr: 'Un ERP/CRM couvrant le cycle de vie des contrats fédéraux, des opportunités aux contrats et à la finance. L’automatisation fait gagner plus de 30 heures de travail manuel par semaine.',
    },
    badges: [
      { value: '200+', label: { en: 'employees', fr: 'employés' } },
      { value: '30+', label: { en: 'modules', fr: 'modules' } },
      { value: '−90%', label: { en: 'Excel work', fr: 'de travail sous Excel' } },
    ],
    stack: ['Angular 13', 'Node.js', 'Express', 'MongoDB', 'Socket.IO'],
  },
  {
    id: 'sendatrack',
    company: 'Sendatrack',
    period: { en: 'Sep 2022 — Dec 2022', fr: 'Sept. 2022 — Déc. 2022' },
    role: { en: 'Full-stack developer · Internship', fr: 'Développeur full-stack · Stage' },
    summary: {
      en: 'Real-time map features for a B2B fleet-tracking platform, on top of Laravel REST APIs.',
      fr: 'Cartographie temps réel pour une plateforme B2B de suivi de flotte, sur des API REST Laravel.',
    },
    stack: ['Angular 13', 'Leaflet', 'Laravel'],
  },
  {
    id: 'premo',
    company: 'PREMO Mediterranean',
    period: { en: 'Mar 2022 — Sep 2022', fr: 'Mars 2022 — Sept. 2022' },
    role: {
      en: 'Web & mobile software engineer · End-of-studies internship',
      fr: 'Ingénieur logiciel web et mobile · Stage de fin d’études',
    },
    summary: {
      en: 'Replaced paper forms on the shop floor: team leads declare their shift on a tablet, managers track productivity and scrap per line on the web.',
      fr: 'Remplacement des formulaires papier en atelier : les chefs d’équipe déclarent sur tablette, les responsables suivent productivité et scrap par ligne sur le web.',
    },
    stack: ['Spring Boot', 'Angular', 'Android', 'MongoDB'],
  },
  {
    id: 'sat',
    company: 'Smart Automation Technologies',
    period: { en: 'Aug 2021 — Jan 2022', fr: 'Août 2021 — Janv. 2022' },
    role: {
      en: 'Full-stack web developer · Internship',
      fr: 'Développeur web full-stack · Stage',
    },
    summary: {
      en: 'An institutional portal for employment and social services: Angular SPA with SSR and a Node.js / Express API.',
      fr: 'Un portail institutionnel pour l’emploi et les services sociaux : SPA Angular avec SSR et API Node.js / Express.',
    },
    badges: [{ value: '40+', label: { en: 'business modules', fr: 'modules métier' } }],
    stack: ['Angular 11', 'Node.js', 'Express', 'MongoDB'],
  },
];
