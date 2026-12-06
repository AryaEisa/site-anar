import { useMenuList } from '@bookingsystemadvancedorg/site-kit';
import { isLunchCategory } from '../data/booqyMenu';
import { hidingCss } from '../lib/orderCategoryCss';

/**
 * Lunch buffe (kategorin "Dagens lunch Buffe" i Booqy) står på sin egen sida och går inte att beställa för avhämtning,
 * så den ska inte vara med bland kategorierna på /bestall. Kitets beställsida kan inte filtrera sin meny (OrderFlow har
 * inga egenskaper), därför döljs sektionen och knappen med CSS (lib/orderCategoryCss.js). Kategorin står kvar i Booqy och
 * på lunchsidan. Bryggan är tillfällig: den ska bort när Booqy har ett eget val per kategori för vad som går att beställa.
 */
export default function HideLunchFromOrder() {
  const { categories } = useMenuList();
  const css = hidingCss(categories.filter((c) => isLunchCategory(c.name)).map((c) => c.categoryId));
  return css ? <style data-order-without-lunch="">{css}</style> : null;
}
