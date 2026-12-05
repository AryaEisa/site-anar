import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WithSite, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import RestaurantMapSection from './RestaurantMapSection'

function renderMap() {
  const cfg = siteConfig()
  cfg.locations[0] = { ...cfg.locations[0], address: 'Djurgårdsgatan 33, 582 29 Linköping' } as (typeof cfg.locations)[0]
  return render(
    <WithSite config={cfg}>
      <RestaurantMapSection />
    </WithSite>,
  )
}

describe('RestaurantMapSection: Googles karta hämtas först när gästen ber om det', () => {
  it('shows no map and contacts no one before the press: no iframe, and no Google map address anywhere in the page', () => {
    const { container } = renderMap()
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.innerHTML).not.toContain('output=embed')
    // förklaringen och knappen finns, så gästen vet vad som händer
    expect(screen.getByText(/Kartan hämtas från Google Maps/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Visa kartan' })).toBeInTheDocument()
  })

  it('still shows the address from Booqy and the link that opens the directions (a plain link, nothing is loaded by it)', () => {
    renderMap()
    expect(screen.getByText(/Djurgårdsgatan 33/)).toBeInTheDocument()
    const nav = screen.getByRole('link', { name: 'Navigera hit' })
    expect(nav).toHaveAttribute('href', expect.stringContaining('https://www.google.com/maps/dir/?api=1&destination='))
    expect(nav).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('loads the map after the press, for the address from Booqy, with no referrer, and moves the focus to it', async () => {
    const user = userEvent.setup()
    const { container } = renderMap()
    await user.click(screen.getByRole('button', { name: 'Visa kartan' }))

    const frame = container.querySelector('iframe')!
    expect(frame).not.toBeNull()
    expect(frame.getAttribute('src')).toContain('https://maps.google.com/maps?q=')
    expect(decodeURIComponent(frame.getAttribute('src')!)).toContain('Djurgårdsgatan 33, 582 29 Linköping')
    expect(frame).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(frame).toHaveAttribute('title', 'Karta: ANAR Restaurang & Bar')
    expect(frame).toHaveFocus()
    // förklaringen och knappen är borta
    expect(screen.queryByRole('button', { name: 'Visa kartan' })).not.toBeInTheDocument()
  })

  it('remembers nothing: a new render shows the button again', async () => {
    const user = userEvent.setup()
    const first = renderMap()
    await user.click(screen.getByRole('button', { name: 'Visa kartan' }))
    first.unmount()
    const second = renderMap()
    expect(second.container.querySelector('iframe')).toBeNull()
    expect(screen.getByRole('button', { name: 'Visa kartan' })).toBeInTheDocument()
  })
})
