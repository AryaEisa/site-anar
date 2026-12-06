import { describe, expect, it, vi } from 'vitest'
import { PLACEHOLDER_MARKER } from '.'
import { placeholderOfferFetch } from './offer'
import { OFFER } from './site'

const API = 'https://api.test'
const OFFER_URL = `${API}/m/offer?locationId=loc1`
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const signup = (locationId: string) => ({ method: 'POST', body: JSON.stringify({ locationId, email: 'a@b.se', consent: true }) })

const real = (answer: () => Response | Promise<Response>) => vi.fn(async () => answer()) as unknown as typeof fetch & ReturnType<typeof vi.fn>

describe('exempel på välkomsterbjudandet i dev', () => {
  it('visar exempelerbjudandet när Booqy svarar att inget är påslaget', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const f = placeholderOfferFetch(real(() => ok({ offer: null })), [API])
    const body = await (await f(OFFER_URL)).json()
    expect(body.offer).toEqual(OFFER)
    expect(info).toHaveBeenCalledTimes(1)
    expect(String(info.mock.calls[0][0])).toContain(PLACEHOLDER_MARKER)
    // en gång, inte vid varje fråga
    await f(OFFER_URL)
    expect(info).toHaveBeenCalledTimes(1)
    info.mockRestore()
  })

  it('visar det också när platsen saknar erbjudandet helt (404)', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const f = placeholderOfferFetch(real(() => new Response('{}', { status: 404 })), [API])
    expect((await (await f(OFFER_URL)).json()).offer).toEqual(OFFER)
  })

  it('är ett erbjudande som kitet kan visa: alla fält, rimliga värden, och visas snart på alla sidor och på telefon', () => {
    expect(Object.keys(OFFER).sort()).toEqual(
      ['buttonLabel', 'delaySeconds', 'dishName', 'frequency', 'headline', 'imageUrl', 'minOrderOre', 'pages', 'percent', 'scrollPercent', 'showOnMobile', 'text', 'validDays'].sort(),
    )
    expect(OFFER.percent).toBeGreaterThan(0)
    expect(OFFER.headline).toContain('10 %')
    expect(['all', 'menu']).toContain(OFFER.pages)
    expect(['visit', 'page']).toContain(OFFER.frequency)
    expect(OFFER.delaySeconds).toBeLessThanOrEqual(5)
    expect(OFFER.showOnMobile).toBe(true)
    expect(OFFER.pages).toBe('all')
  })

  it('låter ett riktigt erbjudande från Booqy gå före, och skickar registreringen dit', async () => {
    const reply = { offer: { ...OFFER, percent: 15, headline: 'Riktigt erbjudande' } }
    const backend = real(() => ok(reply))
    const f = placeholderOfferFetch(backend, [API])
    expect((await (await f(OFFER_URL)).json()).offer.headline).toBe('Riktigt erbjudande')
    await f(`${API}/m/signup`, signup('loc1'))
    // både frågan och registreringen gick till Booqy
    expect(backend).toHaveBeenCalledTimes(2)
  })

  it('skickar registreringen för EXEMPELerbjudandet ingenstans: inget går till Booqy och gästen får "skickad"', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const backend = real(() => ok({ offer: null }))
    const f = placeholderOfferFetch(backend, [API])
    await f(OFFER_URL)
    backend.mockClear()
    const res = await f(`${API}/m/signup`, signup('loc1'))
    expect(await res.json()).toEqual({ sent: true })
    expect(backend).not.toHaveBeenCalled()
  })

  it('skickar en registrering för en annan plats, eller före någon fråga, till Booqy som vanligt', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const backend = real(() => ok({ offer: null }))
    const f = placeholderOfferFetch(backend, [API])
    await f(`${API}/m/signup`, signup('loc1')) // exemplet har inte visats än
    expect(backend).toHaveBeenCalledTimes(1)
    await f(OFFER_URL)
    await f(`${API}/m/signup`, signup('annan-plats'))
    expect(backend).toHaveBeenCalledTimes(3) // frågan och den andra registreringen gick vidare
  })

  it('hittar inte på något när Booqy inte svarar eller svarar med ett fel, eller svarar med något oväntat', async () => {
    const down = placeholderOfferFetch(real(() => Promise.reject(new TypeError('offline'))), [API])
    await expect(down(OFFER_URL)).rejects.toThrow('offline')
    const broken = placeholderOfferFetch(real(() => new Response('{}', { status: 500 })), [API])
    expect((await broken(OFFER_URL)).status).toBe(500)
    const odd = placeholderOfferFetch(real(() => ok({ something: 'else' })), [API])
    expect(await (await odd(OFFER_URL)).json()).toEqual({ something: 'else' })
  })

  it('rör inte andra anrop, och inget som inte går till Booqys API', async () => {
    const backend = real(() => ok({ ok: true }))
    const f = placeholderOfferFetch(backend, [API])
    await f(`${API}/locations/loc1/menu`)
    await f('https://example.test/m/offer?locationId=loc1')
    expect(backend).toHaveBeenCalledTimes(2)
  })
})
