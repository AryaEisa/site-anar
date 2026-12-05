import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@bookingsystemadvancedorg/site-kit', () => ({ useLanguage: () => ({ lang: 'sv' }) }))
vi.mock('../i18n/LanguageContext', async () => {
  const { STRINGS } = await import('../i18n/strings')
  return { useLanguage: () => ({ t: (key: string) => (STRINGS as Record<string, string>)[key] ?? key }) }
})

import Seo from './Seo'

const meta = (attr: 'property' | 'name', key: string) =>
  document.head.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content')

afterEach(() => {
  vi.unstubAllEnvs()
  document.head.querySelectorAll('meta').forEach((m) => m.remove())
})

describe('Seo', () => {
  it("points og:url and the share pictures at the restaurant's own domain once it exists", () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', 'https://www.anarrestaurang.se')
    render(<MemoryRouter initialEntries={['/meny']}><Seo /></MemoryRouter>)
    expect(meta('property', 'og:url')).toBe('https://www.anarrestaurang.se/meny')
    expect(meta('property', 'og:image')).toBe('https://www.anarrestaurang.se/og.webp')
    expect(meta('name', 'twitter:image')).toBe('https://www.anarrestaurang.se/og.webp')
  })

  it('uses the address the page is on while there is no domain (not the old site)', () => {
    vi.stubEnv('VITE_CANONICAL_ORIGIN', '')
    render(<MemoryRouter initialEntries={['/']}><Seo /></MemoryRouter>)
    expect(meta('property', 'og:url')).toBe(`${window.location.origin}/`)
    expect(meta('property', 'og:image')).toBe(`${window.location.origin}/og.webp`)
    expect(document.head.innerHTML).not.toContain('anarrestaurang.com')
  })
})
