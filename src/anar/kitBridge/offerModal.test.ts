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
    ? `<div class="offer-ticket"><div class="offer-stub"><span class="offer-stub-percent">10<small>%</small></span></div><div class="offer-body"><button class="offer-close" type="button">X</button><form><input id="email" /></form></div></div>`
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

  it('treats a press on the background as a press on the close button, and a press on the ticket as nothing', async () => {
    const content = page()
    stop = installOfferModal()
    const aside = card(content)
    await tick()

    aside.querySelector<HTMLElement>('.offer-body')!.click()
    aside.querySelector<HTMLInputElement>('#email')!.click()
    await tick()
    expect(aside).not.toHaveAttribute('data-offer-collapsed')
    expect(aside).toHaveAttribute('role', 'dialog')

    aside.click() // bakgrunden är kortet självt
    await tick()
    expect(aside).toHaveAttribute('data-offer-collapsed') // som kryssknappen: hopfälld till cirkeln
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

  describe('when the guest closes the box without taking the code', () => {
    const bubbleOf = (aside: Element) => aside.querySelector<HTMLButtonElement>(':scope > .offer-bubble')

    it('folds it into a circle with the percent instead of letting the kit close it, and lets go of the page', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)

      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      expect(kitClose).not.toHaveBeenCalled() // kitet får inte veta, annars minns det "stängd" och visar inget mer
      expect(aside).toHaveAttribute('data-offer-collapsed')
      expect(aside).toHaveAttribute('role', 'region')
      expect(aside).not.toHaveAttribute('data-offer-modal')
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
      expect(html.style.overflow).toBe('')
      const bubble = bubbleOf(aside)!
      expect(bubble).not.toBeNull()
      expect(bubble.textContent).toBe('10 %')
      expect(bubble.querySelector('span')).toHaveAttribute('translate', 'no')
      expect(bubble).toHaveAttribute('aria-label', 'Öppna erbjudandet: 10 % rabatt')
      expect(bubble.type).toBe('button')
    })

    it('folds it when the background is pressed, and when Escape is pressed in the box (the kit does not see the key)', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)
      const kitKey = vi.fn()
      window.addEventListener('keydown', kitKey) // kitets egen Escape-lyssnare (bubbelfasen på window)

      aside.click() // bakgrunden
      await tick()
      expect(aside).toHaveAttribute('data-offer-collapsed')
      expect(kitClose).not.toHaveBeenCalled()

      bubbleOf(aside)!.click() // öppna igen
      await tick()
      expect(document.activeElement).toBe(aside)
      aside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await tick()
      expect(kitKey).not.toHaveBeenCalled()
      expect(aside).toHaveAttribute('data-offer-collapsed')
      window.removeEventListener('keydown', kitKey)
    })

    it('does not fold on Escape when the focus is outside the box (a pop-up opened from it, for example)', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      const outside = document.createElement('button')
      document.body.appendChild(outside)
      outside.focus()
      const kitKey = vi.fn()
      window.addEventListener('keydown', kitKey)
      outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(kitKey).toHaveBeenCalledTimes(1)
      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      window.removeEventListener('keydown', kitKey)
    })

    it('opens the box again when the circle is pressed: a dialog, the rest inert, the page locked, focus in the box, no circle', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      bubbleOf(aside)!.click()
      await tick()

      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      expect(aside).toHaveAttribute('role', 'dialog')
      expect(aside).toHaveAttribute('data-offer-modal')
      expect(document.activeElement).toBe(aside)
      expect(document.getElementById('main')).toHaveAttribute('inert')
      expect(html.style.overflow).toBe('hidden')
      expect(bubbleOf(aside)).toBeNull()
    })

    it('puts the focus back where the guest was, and on the circle when the guest was nowhere', async () => {
      const content = page()
      const booking = document.getElementById('booking') as HTMLButtonElement
      booking.focus()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()
      expect(document.activeElement).toBe(booking)

      // andra varvet: gästen tryckte på cirkeln (fokus ligger på den), rutan öppnas och stängs igen: till den nya cirkeln
      bubbleOf(aside)!.focus()
      bubbleOf(aside)!.click()
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()
      expect(document.activeElement).toBe(bubbleOf(aside))
    })

    it('does not fold once the code is taken: the kit closes the card as before and remembers that the code is taken', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)
      aside.classList.add('offer-card--done') // "Koden är på väg!"
      await tick()

      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      expect(kitClose).toHaveBeenCalledTimes(1)
      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      expect(bubbleOf(aside)).toBeNull()

      const kitKey = vi.fn()
      window.addEventListener('keydown', kitKey)
      aside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(kitKey).toHaveBeenCalledTimes(1) // Escape går också till kitet
      window.removeEventListener('keydown', kitKey)
    })

    it('keeps the card folded when the kit draws it again (another page and back), so the box does not open by itself', async () => {
      const content = page()
      stop = installOfferModal()
      const first = card(content)
      await tick()
      first.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      first.remove() // gästen gick till en sida utan erbjudande
      await tick()
      const next = card(content) // och kom tillbaka: kitet ritar kortet öppet igen (gästen hade rört formuläret)
      await tick()

      expect(next).toHaveAttribute('data-offer-collapsed')
      expect(next).toHaveAttribute('role', 'region')
      expect(bubbleOf(next)).not.toBeNull()
      expect(document.querySelectorAll('[inert]')).toHaveLength(0)
      expect(html.style.overflow).toBe('')
    })

    it("opens the box when the kit's own tab is pressed: it is not folded again", async () => {
      const content = page()
      stop = installOfferModal()
      const first = card(content)
      await tick()
      first.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      // gästen bytte sida utan att ha rört formuläret: kitet gör kortet till sin flik
      first.remove()
      const tab = document.createElement('button')
      tab.className = 'offer-tab'
      tab.type = 'button'
      content.appendChild(tab)
      await tick()
      tab.addEventListener('click', () => {
        // kitet byter fliken mot ett öppet kort
        tab.remove()
        card(content)
      })
      tab.click()
      await tick()

      const next = document.querySelector<HTMLElement>('aside.offer-card')!
      expect(next).not.toHaveAttribute('data-offer-collapsed')
      expect(next).toHaveAttribute('role', 'dialog')
      expect(bubbleOf(next)).toBeNull()
    })

    it('hides the circle together with the card while the guest is in the middle of the booking', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()

      document.getElementById('booking')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await tick()
      aside.classList.add('x') // kitet rör kortet: bryggan synkar
      await tick()
      expect(aside).toHaveAttribute('data-offer-hold') // display: none i CSS: cirkeln ligger i kortet
      expect(aside).toHaveAttribute('data-offer-collapsed')
    })

    describe('Veckans erbjudande in the corner', () => {
      function weekly(content: HTMLElement, left: number) {
        const el = document.createElement('aside')
        el.className = 'weekly-offer'
        el.style.bottom = '12px'
        Object.defineProperty(el, 'offsetHeight', { value: 200 })
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left, top: 0, right: left + 300, bottom: 0, width: 300, height: 200, x: left, y: 0, toJSON: () => ({}) })
        content.appendChild(el)
        return el
      }

      it('lifts the circle above a sheet that covers the left corner (a phone) and drops it when the sheet goes', async () => {
        const content = page()
        stop = installOfferModal()
        const aside = card(content)
        await tick()
        const sheet = weekly(content, 12)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('212px') // arkets höjd och dess avstånd till kanten

        sheet.remove()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('lifts the circle above the cookie box too, which is a sheet along the bottom on a phone, and drops it when the guest has answered', async () => {
        const content = page()
        stop = installOfferModal()
        const aside = card(content)
        await tick()
        const box = document.createElement('section')
        box.className = 'cookie-banner'
        box.style.bottom = '13px'
        Object.defineProperty(box, 'offsetHeight', { value: 220 })
        vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ left: 13, top: 0, right: 377, bottom: 0, width: 364, height: 220, x: 13, y: 0, toJSON: () => ({}) })
        content.appendChild(box)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('233px')

        box.remove()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('leaves the circle where the cookie box is centred (a desktop)', async () => {
        const content = page()
        stop = installOfferModal()
        const aside = card(content)
        await tick()
        const box = document.createElement('section')
        box.className = 'cookie-banner'
        box.style.bottom = '26px'
        Object.defineProperty(box, 'offsetHeight', { value: 158 })
        vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ left: 356, top: 0, right: 1070, bottom: 0, width: 714, height: 158, x: 356, y: 0, toJSON: () => ({}) })
        content.appendChild(box)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })

      it('leaves the circle where it is when the pop-up is in the right corner (a desktop)', async () => {
        const content = page()
        stop = installOfferModal()
        const aside = card(content)
        await tick()
        weekly(content, 1100)
        aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
        await tick()
        expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      })
    })

    it('stops cleanly: no circle, no fold mark, no lift left behind', async () => {
      const content = page()
      stop = installOfferModal()
      const aside = card(content)
      await tick()
      {
        const el = document.createElement('aside')
        el.className = 'weekly-offer'
        el.style.bottom = '12px'
        Object.defineProperty(el, 'offsetHeight', { value: 200 })
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 12, top: 0, right: 312, bottom: 0, width: 300, height: 200, x: 12, y: 0, toJSON: () => ({}) })
        content.appendChild(el)
      }
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      await tick()
      expect(bubbleOf(aside)).not.toBeNull()

      stop()
      stop = null
      expect(bubbleOf(aside)).toBeNull()
      expect(aside).not.toHaveAttribute('data-offer-collapsed')
      expect(html.style.getPropertyValue('--offer-bubble-lift')).toBe('')
      // och kitets stängning är inte längre hindrad
      const kitClose = vi.fn()
      aside.querySelector('.offer-close')!.addEventListener('click', kitClose)
      aside.querySelector<HTMLButtonElement>('.offer-close')!.click()
      expect(kitClose).toHaveBeenCalledTimes(1)
    })
  })
})
