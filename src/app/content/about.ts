import type { Localized } from '../i18n/lang';

export const about: { readonly lead: Localized; readonly rest: Localized } = {
  lead: {
    en: 'I’m Soufiane, a full-stack engineer in Tangier. For four years I’ve worked on software people open every morning: ledgers, invoices, purchase orders, timesheets.',
    fr: 'Je suis Soufiane, ingénieur full-stack à Tanger. Depuis quatre ans, je travaille sur des logiciels que les gens ouvrent chaque matin : grands livres, factures, bons de commande, feuilles de temps.',
  },
  rest: {
    en: 'There, mistakes are visible and expensive, so I write predictable, readable code: mostly Angular and TypeScript, plus Node.js and Spring Boot on the server.',
    fr: 'Là, les erreurs se voient et coûtent cher : j’écris donc du code prévisible et lisible, surtout en Angular et TypeScript, et avec Node.js et Spring Boot côté serveur.',
  },
};
