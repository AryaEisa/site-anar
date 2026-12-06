import menu from './menu.json'

/**
 * Den här sajtens exempeldata för dev (se README.md, "Exempeldata i dev").
 * Byt innehållet per restaurang; formen är Booqys (GET /site-config,
 * GET /locations/{id}/menu). Allt annat i mappen är samma för alla sajter.
 */

export type Interval = { opensAt: string; closesAt: string }
export type Hours = Partial<Record<Weekday, Interval[]>>
export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'

const day = (opensAt: string, closesAt: string): Interval[] => [{ opensAt, closesAt }]

/** Öppettider när platsen saknar egna (alla dagar tomma). */
export const HOURS: Hours = {
  monday: [],
  tuesday: day('11:00', '21:00'),
  wednesday: day('11:00', '21:00'),
  thursday: day('11:00', '21:00'),
  friday: day('11:00', '22:00'),
  saturday: day('12:00', '22:00'),
  sunday: [],
}

/** Platsen när restaurangen inte har lagt in någon än. */
export const LOCATION = {
  name: 'Anar',
  address: 'Djurgårdsgatan 33A, 582 29 Linköping',
  phoneNumber: '+46760056857',
  email: 'info@anarrestaurang.se',
}

/** Menyn när platsen saknar en (Anars meny i Booqys form). */
export const MENU: { items: unknown[]; categories: unknown[] } = menu

/**
 * Välkomsterbjudandet när platsen inte har något påslaget i Booqy Admin (GET /m/offer svarar `{ "offer": null }`), i Booqys
 * form (kitets `Offer`). Bara i dev (offer.ts): prod visar aldrig ett exempelerbjudande, för det skulle lova gästerna en
 * rabatt som backenden inte ger. Visas efter 4 sekunder eller när gästen rullat en fjärdedel, på alla sidor utom bokning,
 * beställning och kassa, och även på telefon, så att utseendet går att bedöma.
 */
export const OFFER = {
  percent: 10,
  minOrderOre: 0,
  validDays: 30,
  headline: '10 % på din nästa beställning',
  text: 'Lämna din e-post så skickar vi rabattkoden direkt. Du får våra erbjudanden och kan avsluta när du vill.',
  buttonLabel: 'Skicka min rabattkod',
  imageUrl: null,
  dishName: null,
  delaySeconds: 4,
  scrollPercent: 25,
  pages: 'all',
  frequency: 'visit',
  showOnMobile: true,
}
