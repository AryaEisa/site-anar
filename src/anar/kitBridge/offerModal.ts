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
 * Stänger gästen rutan utan att ta koden (kryssknappen, Escape eller ett tryck på bakgrunden) fälls den ihop till en cirkel med
 * rabatten ("10 %") nere till vänster (owner 2026-12-05), och ett tryck på cirkeln öppnar rutan igen. Kitet har ingen väg
 * tillbaka efter en stängning (det kommer ihåg "stängd" och visar inte kortet mer under besöket), så kitets stängning hindras
 * (klicket och Escape fångas i fångstfasen innan kitet ser dem): kitet tror att kortet fortfarande är öppet, och bryggan döljer
 * biljetten (`data-offer-collapsed`, welcome-offer.css) och lägger cirkeln (`.offer-bubble`) i kortet. Då hamnar inget nytt i
 * webbläsaren (ingen lagringsnyckel) och kitets logik för sidbyte gäller som förut: kortet lever kvar så länge kitet har det, och
 * gästen kan fortfarande ta koden. Byter gästen sida utan att ha rört formuläret gör kitet kortet till sin egen flik
 * (`.offer-tab`), som har samma utseende som cirkeln (welcome-offer.css); ett tryck på den öppnar rutan (flaggan nollas).
 * Har gästen tagit koden ("Koden är på väg!") stänger kryssknappen som förut, utan cirkel (kitet kommer ihåg att koden är tagen).
 * En ny omladdning av sidan visar rutan igen efter kitets fördröjning (kitet har inte fått veta att gästen stängde den).
 * Cirkeln ligger över Veckans erbjudande eller cookie-rutan när de täcker hörnet (ett ark längst ned på telefon): `--offer-bubble-lift`.
 *
 * Temporärt, som de andra bryggorna: när kitet har ett eget val "ruta över skärmen" tas den här modulen och
 * welcome-offer.css bort. Kitet känns igen på klasserna `offer-card`, `offer-card--open`, `offer-card--done`, `offer-peek-open`,
 * `offer-stub-percent`, `offer-tab` och `offer-close`.
 */

const CARD = 'aside.offer-card'
const OPEN = 'offer-card--open'
const DONE = 'offer-card--done'
const FOLDED = 'data-offer-collapsed'
const BUBBLE = 'offer-bubble'
const LIFT = '--offer-bubble-lift'
/** Börjar Veckans erbjudande närmare vänsterkanten än så täcker det cirkeln (56 px, 12 px från kanten, och luft). */
const BUBBLE_ZONE = 80
/** Det som kan ligga över cirkelns hörn: Veckans erbjudande och cookie-rutan (CookieBanner.jsx). */
const COVERS = '.weekly-offer, .cookie-banner'
/** Bokningsrutan (kitets flöde i Anars panel) och hållningsbannern: att gästen använt dem är att hen är mitt i bokningen. */
const BOOKING = '.kit-panel, .hold-banner'

/** Rabatten som siffror ("10") ur kortets stubb eller flik, så att cirkeln visar samma som kortet. */
function percentOf(card: HTMLElement): string | null {
  const text = card.querySelector('.offer-stub-percent, .offer-peek-percent')?.textContent ?? ''
  return text.match(/\d+(?:[.,]\d+)?/)?.[0] ?? null
}

function makeBubble(card: HTMLElement, onOpen: () => void): HTMLButtonElement {
  const percent = percentOf(card)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = BUBBLE
  // Kitets översättare tar aria-label på nya noder; siffran i cirkeln är skyddad.
  button.setAttribute('aria-label', percent ? `Öppna erbjudandet: ${percent} % rabatt` : 'Öppna erbjudandet')
  const label = document.createElement('span')
  label.setAttribute('aria-hidden', 'true')
  label.setAttribute('translate', 'no')
  label.textContent = percent ? `${percent} %` : '%'
  button.append(label)
  button.addEventListener('click', onOpen)
  return button
}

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
    close(fallback: HTMLElement | null = null) {
      card.removeEventListener('click', onClick)
      rest.release()
      unlock()
      if (card.isConnected) {
        if (hadRole) card.setAttribute('role', hadRole)
        else card.removeAttribute('role')
        card.removeAttribute('aria-modal')
        card.removeAttribute('data-offer-modal')
      }
      // Kortet tas bort när gästen stänger det, och fokus ligger då på <body>: tillbaka dit gästen var (om hen var någonstans),
      // annars till `fallback` (cirkeln när rutan fälldes ihop, så att tangentbordet och skärmläsaren vet att den finns).
      const lost = !document.activeElement || document.activeElement === document.body || card.contains(document.activeElement)
      if (!lost) return
      const target = before && before !== document.body && before.isConnected ? before : fallback
      target?.focus({ preventScroll: true })
    },
  }
}

export function installOfferModal(): () => void {
  // Kortet har fällts ut en gång av oss; gästen kan sedan själv välja något annat (kitet har ingen väg tillbaka till fliken).
  const expanded = new WeakSet<Element>()
  let active: ReturnType<typeof open> | null = null
  // Gästen har börjat använda bokningen på den här sidan: erbjudandet göms då tills hen byter sida.
  let busy = false
  // Gästen har stängt rutan utan att ta koden: den är en cirkel tills hen trycker på den (eller på kitets flik). Flaggan lever
  // kvar när kitet tar bort kortet och ritar det igen (en annan sida, tillbaka), så att rutan inte öppnas av sig själv igen.
  let folded = false
  let path = window.location.pathname
  let coverWatch: ResizeObserver | null = null

  // Cirkeln (och kitets flik, som ser likadan ut) ligger över det som täcker hörnet nere till vänster: Veckans erbjudande eller
  // cookie-rutan, som på telefon är ett ark längst ned (på en bred skärm ligger de till höger respektive i mitten). Måttet skrivs
  // på <html>, eftersom fliken ligger utanför kortet.
  const updateLift = () => {
    const root = document.documentElement
    let lift = 0
    if (document.querySelector('.offer-bubble, .offer-tab')) {
      for (const cover of document.querySelectorAll<HTMLElement>(COVERS)) {
        coverWatch?.observe(cover)
        if (cover.getBoundingClientRect().left < BUBBLE_ZONE) lift = Math.max(lift, cover.offsetHeight + (parseFloat(getComputedStyle(cover).bottom) || 0))
      }
    }
    if (lift > 0) root.style.setProperty(LIFT, `${Math.round(lift)}px`)
    else root.style.removeProperty(LIFT)
  }
  if (typeof ResizeObserver !== 'undefined') coverWatch = new ResizeObserver(updateLift)

  const sync = () => {
    if (window.location.pathname !== path) {
      path = window.location.pathname
      busy = false
    }
    const card = document.querySelector<HTMLElement>(CARD)
    // Hopfälld: bara när koden inte är tagen (då stänger kitet kortet som förut).
    const isFolded = card !== null && folded && !card.classList.contains(DONE)
    let bubble: HTMLButtonElement | null = null
    if (card) {
      if (busy) card.setAttribute('data-offer-hold', '')
      else card.removeAttribute('data-offer-hold')
      if (isFolded) card.setAttribute(FOLDED, '')
      else card.removeAttribute(FOLDED)
      bubble = card.querySelector<HTMLButtonElement>(`:scope > .${BUBBLE}`)
      if (isFolded && !bubble) {
        bubble = makeBubble(card, unfold)
        card.append(bubble)
      } else if (!isFolded && bubble) {
        bubble.remove()
        bubble = null
      }
    }
    const usable = card && !busy && !isFolded ? card : null
    if (usable && !usable.classList.contains(OPEN) && !expanded.has(usable)) {
      expanded.add(usable)
      usable.querySelector<HTMLButtonElement>('.offer-peek-open')?.click()
    }
    const current = usable && usable.classList.contains(OPEN) ? usable : null
    if (active && active.card !== current) {
      active.close(bubble)
      active = null
    }
    if (current && !active) active = open(current)
    else if (active) {
      active.refresh()
      // Kitet byter formuläret mot "Koden är på väg!" och knappen gästen tryckt på försvinner: fokus tappas då till <body>,
      // bakom en inert sida. Tillbaka till rutan, så att tangentbordet och skärmläsaren har kvar var de är.
      if (!document.activeElement || document.activeElement === document.body) active.card.focus({ preventScroll: true })
    }
    updateLift()
  }

  /** Gästen stänger rutan utan att ta koden: hopfälld till cirkeln. */
  function fold() {
    folded = true
    sync()
  }
  /** Ett tryck på cirkeln: rutan öppnas igen. */
  function unfold() {
    folded = false
    sync()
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

  // Kryssknappen (och ett tryck på bakgrunden, som trycker på den) hindras innan kitet ser klicket, så att kitet inte stänger
  // kortet. Efter att koden tagits (offer-card--done) går klicket vidare: kitet stänger då kortet och minns att koden är tagen.
  const onClick = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest('.offer-tab')) {
      // Kitets egen flik öppnar rutan igen (kitet ritar ett nytt kort): det ska inte fällas ihop på en gång.
      folded = false
      return
    }
    const button = target.closest('.offer-close')
    const card = button?.closest(CARD)
    if (!button || !card || card.classList.contains(DONE)) return
    event.preventDefault()
    event.stopPropagation()
    fold()
  }
  // Escape i rutan fungerar som kryssknappen. Kitet lyssnar på window i bubbelfasen, så fångstfasen på window kommer före den.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    const card = active?.card
    if (!card || card.classList.contains(DONE) || !card.contains(document.activeElement)) return
    event.stopPropagation()
    fold()
  }
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('click', onClick, true)
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('resize', updateLift)

  // Kortet kommer och går (kitet ritar det efter en stund) och byter klass när det fälls ut: båda syns här.
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  sync()

  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('click', onClick, true)
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('resize', updateLift)
    observer.disconnect()
    coverWatch?.disconnect()
    active?.close()
    active = null
    document.documentElement.style.removeProperty(LIFT)
    for (const card of document.querySelectorAll<HTMLElement>(CARD)) {
      card.removeAttribute(FOLDED)
      card.querySelector(`:scope > .${BUBBLE}`)?.remove()
    }
  }
}
