import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WithSite, siteConfig } from '@bookingsystemadvancedorg/site-kit/testing'
import OpeningHoursContent from './OpeningHoursContent'

type Hours = Record<string, { opensAt: string; closesAt: string }[]>
type SpecialDays = { date: string; kind: 'closed' | 'hours' | 'no_online'; intervals?: { opensAt: string; closesAt: string }[]; note?: string }[]

const split: Hours = {
  monday: [{ opensAt: '11:00', closesAt: '14:00' }, { opensAt: '17:00', closesAt: '22:00' }],
  tuesday: [{ opensAt: '11:00', closesAt: '14:30' }, { opensAt: '17:00', closesAt: '21:00' }],
  saturday: [{ opensAt: '12:00', closesAt: '23:00' }],
}

function renderHours(businessHours: Hours, extra: { specialDays?: SpecialDays; pickup?: boolean } = {}) {
  const cfg = siteConfig()
  cfg.locations[0] = {
    ...cfg.locations[0],
    businessHours,
    ...(extra.specialDays ? { specialDays: extra.specialDays } : {}),
    ...(extra.pickup ? { ordering: { pickup: true, prepMinutes: 20 } } : {}),
  } as (typeof cfg.locations)[0]
  return render(
    <WithSite config={cfg}>
      <OpeningHoursContent accordion />
    </WithSite>,
  )
}

/** Raderna i en lista som { dag: tider }. */
const rowsOf = (name: string) => {
  const region = screen.getByRole('region', { name })
  return Object.fromEntries([...region.querySelectorAll('.opening-hours-acc-row')].map((r) => [r.querySelector('dt')!.textContent, r.querySelector('dd')!.textContent]))
}

const headings = () => screen.getAllByRole('button').map((b) => b.textContent)

describe('Opening hours as an accordion', () => {
  it("shows the restaurant's own list as a heading, closed to begin with", () => {
    renderHours(split)
    expect(screen.getByRole('button', { name: 'ANAR Restaurang & Bar' })).toHaveAttribute('aria-expanded', 'false')
  })

  it("takes every time from Booqy's opening hours, as the restaurant entered them", () => {
    renderHours(split)
    expect(rowsOf('ANAR Restaurang & Bar')).toMatchObject({ lördag: '12-23', måndag: '11-14, 17-22', tisdag: '11-14:30, 17-21', söndag: 'Stängt' })
  })

  it("shows only what Booqy has: no lunch, dinner or pickup list of the site's own, even when pickup is on", () => {
    renderHours(split, { pickup: true })
    expect(headings()).toEqual(['ANAR Restaurang & Bar'])
    for (const name of ['Lunch', 'Middag', 'Avhämtning']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('does not cut a long opening range in two: 12:00-23:00 stays 12-23', () => {
    renderHours({ saturday: [{ opensAt: '12:00', closesAt: '23:00' }] })
    expect(rowsOf('ANAR Restaurang & Bar').lördag).toBe('12-23')
  })

  it("lists the days in Anar's order, one row per day", () => {
    renderHours(split)
    expect(Object.keys(rowsOf('ANAR Restaurang & Bar'))).toEqual(['lördag', 'söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag'])
  })

  it("lists Booqy's special days as their own list, and opens one list at a time", async () => {
    const user = userEvent.setup()
    const soon = new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().slice(0, 10)
    renderHours(split, { specialDays: [{ date: soon, kind: 'closed', note: 'Privat sällskap' }] })

    const week = screen.getByRole('button', { name: 'ANAR Restaurang & Bar' })
    const special = screen.getByRole('button', { name: 'Avvikande dagar' })

    await user.click(week)
    expect(week).toHaveAttribute('aria-expanded', 'true')
    expect(special).toHaveAttribute('aria-expanded', 'false')

    await user.click(special)
    expect(week).toHaveAttribute('aria-expanded', 'false')
    expect(special).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: 'Avvikande dagar' })).toHaveTextContent('Privat sällskap')

    await user.click(special)
    expect(screen.getAllByRole('button').filter((b) => b.getAttribute('aria-expanded') === 'true')).toHaveLength(0)
  })

  it('points each heading at its list, so a screen reader reads them together', () => {
    renderHours(split)
    const button = screen.getByRole('button', { name: 'ANAR Restaurang & Bar' })
    expect(document.getElementById(button.getAttribute('aria-controls')!)).toBe(screen.getByRole('region', { name: 'ANAR Restaurang & Bar' }))
  })

  it('has no list of special days when Booqy has none', () => {
    renderHours(split)
    expect(screen.queryByRole('button', { name: 'Avvikande dagar' })).not.toBeInTheDocument()
  })
})
