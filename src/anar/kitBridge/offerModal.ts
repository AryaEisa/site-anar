import { lockPageScroll } from '../lib/pageScrollLock'

/**
 * Välkomsterbjudandet ("10 % på din nästa beställning", kitets `OfferCard`) som en ruta över hela skärmen (owner 2026-12-02).
 *
 * Kitet ritar det som ett kort nere i hörnet, och där la det sig över "Veckans erbjudande" (som också ligger nere till höger,
 * och som ett ark längst ned på telefon): de två rutorna täckte varandra. Nu är erbjudandet en ruta mitt på skärmen med en
 * mörk bakgrund bakom (stilen står i welcome-offer.css) som gästen kan stänga (kryssknappen, Escape eller ett tryck på
 * bakgrunden) eller fylla i. Kitets egen logik är orörd: när kortet visas, på vilka sidor, hur ofta, vad som sparas om att
 * gästen stängt det eller tagit koden (i fliken, inte i en kaka) och räkningen av visningar.
 *
 * Det här gör rutan till en riktig modal, eftersom CSS inte räcker till det:
 *  - kortet blir en dialog (`role="dialog"`, `aria-modal`) som får fokus när den öppnas, och fokus går tillbaka dit gästen var
 *    när den stängs;
 *  - resten av sidan blir `inert` medan rutan är öppen (inget når den med tangentbordet eller en skärmläsare, och Veckans
 *    erbjudande bakom rutan går inte att trycka på), också det som kommer till i sidan efteråt;
 *  - sidan bakom rullar inte (pageScrollLock.ts);
 *  - ett tryck på bakgrunden trycker på kitets egen stängknapp, så att kitet kommer ihåg att gästen stängde den (eller tog
 *    koden, om koden redan skickats);
 *  - på telefon visar kitet först en liten flik (`.offer-peek`) som gästen trycker på för att öppna kortet: den fälls ut direkt,
 *    en gång, så att erbjudandet är samma ruta på alla skärmar och inte en flik som ligger över bordsplanen eller Veckans
 *    erbjudande. Fliken syns aldrig målad: den fälls ut innan webbläsaren ritar.
 *
 * Escape stänger med kitets egen lyssnare (den lyssnar efter ett Escape när fokus är i kortet, och kortet har fokus).
 *
 * Inte mitt i bokningen: har gästen börjat använda bokningen (ett tryck eller tangentbordsfokus i bokningsrutan, som Veckans
 * erbjudande stänger sig av) göms erbjudandet (`data-offer-hold`, welcome-offer.css) i stället för att visas. En ruta över hela
 * skärmen medan ett bord hålls (med klocka) och gästen väljer tid och bord vore i vägen, och kitets eget hörnkort lade sig över
 * bokningen och bordsplanen (e2e-testerna för bokningen hittade det). Kitet visar kortet på en timer eller när sidan rullats,
 * alltså när som helst. Göms det tar kitet inte bort det: byter gästen sida blir det kitets egen flik ("en gång per besök"),
 * eller visas igen på nästa sida, och då är gästen inte längre mitt i bokningen (bryggan glömmer det vid sidbyte).
 * Utseendet hänger på `data-offer-modal` som sätts här, inte på kitets klass.
 *
 * Temporärt, som de andra bryggorna: när kitet har ett eget val "ruta över skärmen" tas den här modulen och
 * welcome-offer.css bort. Kitet känns igen på klasserna `offer-card`, `offer-card--open`, `offer-peek-open` och `offer-close`.
 */

const CARD = 'aside.offer-card'
const OPEN = 'offer-card--open'
/** Bokningsrutan (kitets flöde i Anars panel) och hållningsbannern: att gästen använt dem är att hen är mitt i bokningen. */
const BOOKING = '.kit-panel, .hold-banner'

/** Gör allt i trädet utom kortet (och det som kortet ligger i) `inert`. Anropa `apply` igen när trädet ändrats. */
function makeRestInert(card: HTMLElement) {
  const changed = new Set<HTMLElement>()
  return {
    apply() {
      let node: HTMLElement | null = card
      while (node && node !== document.body) {
        const parent: HTMLElement | null = node.parentElement
        if (!parent) break
        for (const sibling of Array.from(parent.children)) {
          if (sibling === node || !(sibling instanceof HTMLElement) || sibling.hasAttribute('inert')) continue
          if (/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sibling.tagName)) continue
          sibling.setAttribute('inert', '')
          changed.add(sibling)
        }
        node = parent
      }
    },
    release() {
      changed.forEach((el) => el.removeAttribute('inert'))
      changed.clear()
    },
  }
}

function open(card: HTMLElement) {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const hadRole = card.getAttribute('role')
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-modal', 'true')
  card.setAttribute('data-offer-modal', '')
  card.tabIndex = -1
  const unlock = lockPageScroll()
  const rest = makeRestInert(card)
  rest.apply()

  // Ett tryck på bakgrunden (kortet självt, utanför biljetten) är ett tryck på stängknappen.
  const onClick = (event: MouseEvent) => {
    if (event.target === card) card.querySelector<HTMLButtonElement>('.offer-close')?.click()
  }
  card.addEventListener('click', onClick)
  card.focus({ preventScroll: true })

  return {
    card,
    refresh: () => rest.apply(),
    close() {
      card.removeEventListener('click', onClick)
      rest.release()
      unlock()
      if (card.isConnected) {
        if (hadRole) card.setAttribute('role', hadRole)
        else card.removeAttribute('role')
        card.removeAttribute('aria-modal')
        card.removeAttribute('data-offer-modal')
      }
      // Kortet tas bort när gästen stänger det, och fokus ligger då på <body>: tillbaka dit gästen var (om hen var någonstans).
      const lost = !document.activeElement || document.activeElement === document.body || card.contains(document.activeElement)
      if (lost && before && before !== document.body && before.isConnected) before.focus({ preventScroll: true })
    },
  }
}

export function installOfferModal(): () => void {
  // Kortet har fällts ut en gång av oss; gästen kan sedan själv välja något annat (kitet har ingen väg tillbaka till fliken).
  const expanded = new WeakSet<Element>()
  let active: ReturnType<typeof open> | null = null
  // Gästen har börjat använda bokningen på den här sidan: erbjudandet göms då tills hen byter sida.
  let busy = false
  let path = window.location.pathname

  const sync = () => {
    if (window.location.pathname !== path) {
      path = window.location.pathname
      busy = false
    }
    const card = document.querySelector<HTMLElement>(CARD)
    if (card) {
      if (busy) card.setAttribute('data-offer-hold', '')
      else card.removeAttribute('data-offer-hold')
    }
    const usable = card && !busy ? card : null
    if (usable && !usable.classList.contains(OPEN) && !expanded.has(usable)) {
      expanded.add(usable)
      usable.querySelector<HTMLButtonElement>('.offer-peek-open')?.click()
    }
    const current = usable && usable.classList.contains(OPEN) ? usable : null
    if (active && active.card !== current) {
      active.close()
      active = null
    }
    if (current && !active) active = open(current)
    else if (active) {
      active.refresh()
      // Kitet byter formuläret mot "Koden är på väg!" och knappen gästen tryckt på försvinner: fokus tappas då till <body>,
      // bakom en inert sida. Tillbaka till rutan, så att tangentbordet och skärmläsaren har kvar var de är.
      if (!document.activeElement || document.activeElement === document.body) active.card.focus({ preventScroll: true })
    }
  }

  const inBooking = (target: EventTarget | null) => target instanceof Element && target.closest(BOOKING) !== null
  const onPointerDown = (event: PointerEvent) => {
    if (inBooking(event.target)) busy = true
  }
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target
    if (!inBooking(target) || !(target instanceof Element)) return
    try {
      if (target.matches(':focus-visible')) busy = true
    } catch {
      // En webbläsare utan :focus-visible: bara tryck räknas.
    }
  }
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('focusin', onFocusIn)

  // Kortet kommer och går (kitet ritar det efter en stund) och byter klass när det fälls ut: båda syns här.
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  sync()

  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('focusin', onFocusIn)
    observer.disconnect()
    active?.close()
    active = null
  }
}
