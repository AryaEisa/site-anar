import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const menu = vi.hoisted(() => ({ categories: [] as { categoryId: string; name: string }[] }))
vi.mock('@bookingsystemadvancedorg/site-kit', () => ({ useMenuList: () => ({ categories: menu.categories }) }))

import HideLunchFromOrder from './HideLunchFromOrder'
import { hidingCss } from '../lib/orderCategoryCss'

/** Samma form som kitets beställsida (BestallPage): knappar i .chip-rail och en section per kategori i .order-menu. */
function KitOrderMenu({ ids }: { ids: string[] }) {
  return (
    <div className="order-menu">
      <nav className="chip-rail">
        {ids.map((id) => (
          <a key={id} className="chip" href={`#bestall-${id}`}>
            {id}
          </a>
        ))}
      </nav>
      {ids.map((id) => (
        <section key={id} id={`bestall-${id}`} className="menu-section" data-category={id} aria-label={id}>
          <h2 className="menu-section-title">{id}</h2>
        </section>
      ))}
    </div>
  )
}

const shown = (el: Element | null) => getComputedStyle(el as Element).display !== 'none'

describe('HideLunchFromOrder', () => {
  beforeEach(() => {
    menu.categories = []
  })

  it('builds one rule per category for the section and the chip, matched on the id', () => {
    expect(hidingCss(['c354f28e1da'])).toBe(
      '.order-menu section.menu-section[data-category="c354f28e1da"],.order-menu .chip-rail a[href="#bestall-c354f28e1da"]{display:none !important}',
    )
    expect(hidingCss([])).toBe('')
    expect(hidingCss(['a', 'b']).split('\n')).toHaveLength(2)
  })

  it('protects quotes and backslashes in an id so the rule cannot break out of the selector', () => {
    const css = hidingCss(['x"],body{display:none}/*', 'a\\b'])
    expect(css).toContain('data-category="x\\"],body{display:none}/*"')
    expect(css).toContain('data-category="a\\\\b"')
  })

  it('hides the lunch section and its chip on the order page, and nothing else', () => {
    menu.categories = [
      { categoryId: 'c354f28e1da', name: 'Dagens lunch Buffe' },
      { categoryId: 'starters', name: 'Förrätter' },
      { categoryId: 'mains', name: 'Varmrätter' },
    ]
    const { container } = render(
      <>
        <KitOrderMenu ids={['c354f28e1da', 'starters', 'mains']} />
        <HideLunchFromOrder />
      </>,
    )
    expect(container.querySelector('style[data-order-without-lunch]')).toBeInTheDocument()
    expect(shown(container.querySelector('section[data-category="c354f28e1da"]'))).toBe(false)
    expect(shown(container.querySelector('a[href="#bestall-c354f28e1da"]'))).toBe(false)
    for (const id of ['starters', 'mains']) {
      expect(shown(container.querySelector(`section[data-category="${id}"]`))).toBe(true)
      expect(shown(container.querySelector(`a[href="#bestall-${id}"]`))).toBe(true)
    }
  })

  it('knows the lunch category under both names, and any other lunch category', () => {
    menu.categories = [
      { categoryId: 'a', name: 'Lunch buffe' },
      { categoryId: 'b', name: 'Dagens lunch: Kabab' },
      { categoryId: 'c', name: 'Förrätter' },
    ]
    const { container } = render(<HideLunchFromOrder />)
    const css = container.querySelector('style')?.textContent ?? ''
    expect(css).toContain('data-category="a"')
    expect(css).toContain('data-category="b"')
    expect(css).not.toContain('data-category="c"')
  })

  it('renders nothing when the menu has no lunch category', () => {
    menu.categories = [{ categoryId: 'starters', name: 'Förrätter' }]
    const { container } = render(<HideLunchFromOrder />)
    expect(container).toBeEmptyDOMElement()
  })
})
