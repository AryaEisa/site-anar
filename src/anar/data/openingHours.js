/**
 * Öppettiderna som rader per veckodag. Allt kommer från platsens veckotider i
 * Booqy (businessHours, upp till flera pass per dag), precis som restaurangen
 * har skrivit in dem: sidan lägger inte till egna tider. (Tidigare delades
 * passen i "Lunch" och "Middag" vid 16:00 och "Avhämtning" fick samma tider som
 * restaurangen; inget av det finns i Booqy och togs bort 2026-11-30.)
 * dayKey översätts i UI.
 */

/** Anars ordning på veckan i listorna (lördag först). */
export const DAY_ORDER = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const minutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** "11:00" -> "11", "14:30" blir kvar, som i Anars egna tider. */
export const shortTime = (time) => time.replace(/:00$/, '');

const byOpening = (a, b) => minutes(a.opensAt) - minutes(b.opensAt);

/** En rad per dag i Anars ordning, passen som de är skrivna; "closed" när dagen saknar pass. */
export function restaurantRows(businessHours) {
  return DAY_ORDER.map((dayKey) => {
    const ranges = [...(businessHours?.[dayKey] ?? [])].sort(byOpening);
    return ranges.length
      ? { dayKey, hours: ranges.map((r) => `${shortTime(r.opensAt)}-${shortTime(r.closesAt)}`).join(', ') }
      : { dayKey, closed: true };
  });
}
