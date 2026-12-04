import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installOfferModal } from './offerModal'

/*
 * Kitets OfferCard som DOM: <aside class="offer-card [offer-card--open]"> med en biljett, en stängknapp och (hopfälld, på telefon)
 * en flik som fäller ut kortet. Kitet själv (React) är inte med här: testet gör det kitet gör, att byta klass och ta bort kortet.
 */

const html = document.documentElement
let stop: (() => void) | null = null
let scrollTo: ReturnType<typeof vi.spyOn>

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function page() {
  document.body.innerHTML = `
    <div id="root">
      <div class="landing">
        <div class="landing-scrim"></div>
        <div class="landing-content">
          <header id="header"><a id="link" href="/meny">Meny</a></header>
          <main id="main"><section class="kit-panel"><button id="booking">Boka</button></section></main>
          <div id="weekly">Veckans erbjudande</div>
          <footer id="footer">Sidfot</footer>
        </div>
      </div>
    </div>`
  return document.querySelector('.landing-content') as HTMLElement
}

function card(parent: HTMLElement, { open = true }: { open?: boolean } = {}) {
  const aside = document.createElement('aside')
  aside.className = `offer-card${open ? ' offer-card--open' : ''}`
  aside.setAttribute('role', 'region')
  aside.innerHTML = open
    ? `<div class="offer-ticket"><div class="offer-body"><button class="offer-close" type="button">X</button><form><input id="email" /></form></div></div>`
    : `<div class="offer-peek"><button class="offer-peek-open" type="button">10 %</button><button class="offer-close offer-close--peek" type="button">X</button></div>`
  parent.appendChild(aside)
  return aside
}

beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  stop?.()
  stop = null
  scrollTo.mockRestore()
  html.removeAttribute('style')
  document.body.innerHTML = ''
})

describe('installOfferModal', () => {
  it('does nothing while there is no offer card', async () => {
    page()
    stop = installOfferModal()
    await tick()
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(html.style.overflow).toBe('')
  })

  it('makes the open card a modal dialog: role, aria-modal, focus on it, the rest of the page inert, the page behind locked', async () => {
    const content = page()
    stop = installOfferModal()
    const aside = card(content)
    await tick()

    expect(aside).toHaveAttribute('role', 'dialog')
    expect(aside).toHaveAttribute('aria-modal', 'true')
    expect(aside).toHaveAttribute('data-offer-modal') // utseendet i welcome-offer.css hänger på den
    expect(document.activeElement).toBe(aside)
    for (const id of ['header', 'main', 'weekly', 'footer']) expect(document.getElementById(id), id).toHaveAttribute('inert')
    // det som ligger vid sidan av kortets föräldrar, upp till <body>
    expect(document.querySelector('.landing-scrim')).toHaveAttribute('inert')
    // kortet och det det ligger i är inte inert
    for (const el of [aside, content, document.querySelector('.landing'), document.getElementById('root')]) expect(el).not.toHaveAttribute('inert')
    expect(html.style.overflow).toBe('hidden')
  })

  it('presses the close button of the kit when the background is pressed, and not when the ticket is', async () => {
    const content = page()
    stop = installOfferModal()
    const aside = card(content)
    await tick()
    const close = aside.querySelector<HTMLButtonElement>('.offer-close')!
    const onClose = vi.fn()
    close.addEventListener('click', onClose)

    aside.querySelector<HTMLElement>('.offer-body')!.click()
    aside.querySelector<HTMLInputElement>('#email')!.click()
    expect(onClose).not.toHaveBeenCalled()

    aside.click() // bakgrunden är kortet självt
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('opens the collapsed tab (the phone) once, so the offer is the same box on every screen', async () => {
    const content = page()
    stop = installOfferModal()
    const aside = card(content, { open: false })
    const peekOpen = aside.querySelector<HTMLButtonElement>('.offer-peek-open')!
    const onOpen = vi.fn(() => aside.classList.add('offer-card--open')) // kitet fäller ut kortet
    peekOpen.addEventListener('click', onOpen)
    await tick()

    expect(onOpen).toHaveBeenCalledTimes(1)
    await tick()
    expect(aside).toHaveAttribute('role', 'dialog')
    expect(document.getElementById('main')).toHaveAttribute('inert')

    // gästen (eller kitet) fäller ihop det igen: det fälls inte ut på nytt av oss
    aside.classList.remove('offer-card--open')
    await tick()
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(html.style.overflow).toBe('')
  })

  it('lets go of the page when the kit takes the card away: nothing inert, the page unlocked, focus back where the guest was', async () => {
    const content = page()
    const booking = document.getElementById('booking') as HTMLButtonElement
    booking.focus()
    stop = installOfferModal()
    const aside = card(content)
    await tick()
    expect(document.activeElement).toBe(aside)

    aside.remove()
    await tick()
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(html.style.overflow).toBe('')
    expect(document.activeElement).toBe(booking)
  })

  it('makes what is added to the page while the card is open inert too, and leaves what was inert before as it was', async () => {
    const content = page()
    document.getElementById('footer')!.setAttribute('inert', '') // t.ex. headern när telefonmenyn är öppen
    stop = installOfferModal()
    const aside = card(content)
    await tick()

    // Veckans erbjudande kommer 1,2 s efter sidan, alltså ofta medan rutan redan är öppen
    const late = document.createElement('aside')
    late.className = 'weekly-offer'
    content.appendChild(late)
    await tick()
    expect(late).toHaveAttribute('inert')

    aside.remove()
    await tick()
    expect(late).not.toHaveAttribute('inert')
    expect(document.getElementById('footer')).toHaveAttribute('inert') // inte vår, den släpps inte
  })

  it('stops cleanly: nothing inert, the page unlocked, the role of the card put back', async () => {
    const content = page()
    stop = installOfferModal()
    const aside = card(content)
    await tick()

    stop()
    stop = null
    expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    expect(html.style.overflow).toBe('')
    expect(aside).toHaveAttribute('role', 'region')
    expect(aside).not.toHaveAttribute('aria-modal')
    expect(aside).not.toHaveAttribute('data-offer-modal')
  })

  it('takes the focus back to the box when the button the guest pressed is gone, so it is not lost behind an inert page', async () => {
    const content = page()
    stop = installOfferModal()
    const aside = card(content)
    await tick()
    const email = aside.querySelector<HTMLInputElement>('#email')!
    email.focus()
    expect(document.activeElement).toBe(email)

    email.remove() // kitet byter formuläret mot "Koden är på väg!"
    await tick()
    expect(document.activeElement).toBe(aside)
  })

  describe('when the guest is in the middle of the booking', () => {
    it('holds the offer back (hidden for the guest) instead of showing a box over the booking: no dialog, nothing inert, the page not locked', async () => {
      const content = page()
      stop = installOfferModal()
      // gästen tryckte i bokningen innan erbjudandet kom
      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      const aside = card(content)
      await tick()

      expect(aside).toHaveAttribute('data-offer-hold')
      expect(aside).toHaveAttribute('role', 'region')
      expect(aside).not.toHaveAttribute('data-offer-modal')
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
      expect(html.style.overflow).toBe('')
    })

    it('does not open the collapsed tab either, and keyboard focus in the booking counts as well', async () => {
      const content = page()
      stop = installOfferModal()
      const booking = document.getElementById('booking') as HTMLButtonElement
      // :focus-visible finns inte i jsdom: tangentbordsfokus efterliknas
      vi.spyOn(booking, 'matches').mockImplementation((selector: string) => selector === ':focus-visible')
      booking.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      const aside = card(content, { open: false })
      const onOpen = vi.fn()
      aside.querySelector('.offer-peek-open')!.addEventListener('click', onOpen)
      await tick()

      expect(onOpen).not.toHaveBeenCalled()
      expect(aside).toHaveAttribute('data-offer-hold')
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
    })

    it('does not count a press inside the offer itself, or elsewhere on the page', async () => {
      const content = page()
      stop = installOfferModal()
      document.getElementById('footer')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      const aside = card(content)
      await tick()
      expect(aside).toHaveAttribute('role', 'dialog')
      expect(aside).not.toHaveAttribute('data-offer-hold')
    })

    it('forgets that the guest was in the booking when the page changes: the next page gets the box', async () => {
      const content = page()
      window.history.replaceState(null, '', '/')
      stop = installOfferModal()
      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      const first = card(content)
      await tick()
      expect(first).toHaveAttribute('data-offer-hold')

      // gästen byter sida: kitet har ritat om kortet på nästa sida
      first.remove()
      window.history.replaceState(null, '', '/meny')
      const next = card(content)
      await tick()
      expect(next).not.toHaveAttribute('data-offer-hold')
      expect(next).toHaveAttribute('role', 'dialog')
      window.history.replaceState(null, '', '/')
    })
  })
})
