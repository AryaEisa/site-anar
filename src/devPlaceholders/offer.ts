import { PLACEHOLDER_MARKER } from '.'
import { OFFER } from './site'

/**
 * Exempel på välkomsterbjudandet i dev (se README.md, "Exempeldata i dev"; erbjudandet är Anars egen tillägg till exempeldatan,
 * därför en egen fil och inte en rad i index.ts, som är densamma för alla sajter).
 *
 * Restaurangen slår på erbjudandet under Marknadsföring i Booqy Admin. Så länge GET /m/offer svarar `{ "offer": null }` (eller
 * 404) visar dev-bygget exempelerbjudandet i site.ts, så att rutan, cirkeln och formuläret går att bedöma. Riktiga data går
 * alltid före: så fort Booqy svarar med ett erbjudande används det, och registreringen går då till Booqy som vanligt.
 *
 * Registreringen (POST /m/signup) för EXEMPELerbjudandet skickas ingenstans: ingen e-post lämnar webbläsaren, ingen kod
 * skapas och inget mejl går iväg. Bara dev-bygget har den här modulen (main.tsx laddar den när VITE_BOOQY_PLACEHOLDERS är
 * "true"); i prod- och testbyggena kommer den aldrig med (bundle.test.ts letar efter markören). Prod visar aldrig exempel.
 */

type Fetch = typeof fetch

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function bodyOf(init?: RequestInit): Record<string, unknown> {
  try {
    return typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** fetch med exempelerbjudandet framför Booqys API. `apiBases` är API:ts adresser; allt annat går rakt igenom. */
export function placeholderOfferFetch(realFetch: Fetch, apiBases: string[]): Fetch {
  // Platser där erbjudandet vi visar är exemplet (och registreringen därför inte ska skickas).
  const example = new Set<string>()
  let announced = false

  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const base = apiBases.find((b) => b && url.startsWith(b))
    if (!base) return realFetch(input, init)
    const [route, search = ''] = url.slice(base.length).split('?')
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()

    if (method === 'GET' && route === '/m/offer') {
      const res = await realFetch(input, init)
      if (res.ok) {
        const body = (await res.clone().json().catch(() => null)) as { offer?: unknown } | null
        // Ett riktigt erbjudande, eller ett svar vi inte känner igen: orört.
        if (!body || typeof body !== 'object' || !('offer' in body) || body.offer) return res
      } else if (res.status !== 404) {
        return res
      }
      example.add(new URLSearchParams(search).get('locationId') ?? '')
      if (!announced) {
        announced = true
        console.info(
          `[${PLACEHOLDER_MARKER}] Exempeldata i dev: välkomsterbjudandet är inte påslaget i Booqy och visas med exempel (registreringen skickas ingenstans). Prod visar aldrig exempel.`,
        )
      }
      return json({ offer: OFFER })
    }

    if (method === 'POST' && route === '/m/signup' && example.has(String(bodyOf(init).locationId ?? ''))) {
      return json({ sent: true })
    }

    return realFetch(input, init)
  }
}

/** Startas från main.tsx i dev-bygget, efter de andra exempeldatana. */
export function startOfferPlaceholder(apiBaseUrl: string | undefined): void {
  const bases = [apiBaseUrl ?? '', '/api', `${window.location.origin}/api`].filter(Boolean)
  window.fetch = placeholderOfferFetch(window.fetch.bind(window), [...new Set(bases)])
}
