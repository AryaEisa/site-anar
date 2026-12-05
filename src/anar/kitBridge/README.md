# Temporary bridge: the floor plan starts in 2D

site-kit (0.5.0 too) starts the floor plan in booking step 3 in 3D
(`useState('3d')` in `BokaBordPage.tsx`, no setting). Anar wants 2D first,
with 3D as a choice, so `floorView.ts` presses the kit's "2D" button the
first time a view toggle (`.floor-view-toggle`) is drawn, before the first
frame. The guest's own choice is remembered until the page reloads.
Installed in `src/main.tsx` (`installDefault2dView()`).

When the site bumps to a site-kit release with its own default view (or a
setting for it), delete this folder and the `installDefault2dView()` call in
`src/main.tsx`.

Anar's table colours are the `--seat-*` tokens in `src/anar/styles/kit.css`;
the table picker itself (breathing tables, pick effect, glide) is the kit's
since 0.4.0.

## Second bridge: names on doors and windows (`planLabels.ts`)

The layout API gives every door a `kind` ("entrance", "kitchen"), but site-kit
draws all doors alike and its types leave `kind` out. `planLabels.ts` fetches
the same layout (`layoutApi.getPublicActiveLayout`) and puts a small text on
each door and window in the 2D and 3D plan (Entré, Kök, Dörr, Fönster). It is
installed from `SiteLayout.jsx` with the location id, the styles are in
`src/anar/styles/plan-labels.css`, and the kit's translator translates the
text because it is real text in the page.

It matches by order (the N-th door in the page is the N-th door in the data)
and names nothing when the counts differ. When site-kit names doors and
windows itself, delete `planLabels.ts`, its test, `plan-labels.css` and the
`installPlanLabels` call in `SiteLayout.jsx`.

## Third to ninth bridge: the table choice, the magnifying lens, the zoom buttons, the booking sections, the warning and the plan text

Both work on booking step 3 ("Välj ert bord") and are installed together with
`planLabels.ts` from `SiteLayout.jsx`. `layoutData.ts` fetches the layout once
per location for all of them.

- `tableMode.ts` (+ `plan-mode.css`): two choices at the top of step 3,
  "Automatiskt vald" (first) and "Välj bord själv", none chosen at first. In the
  first the bridge presses one of the kit's table buttons (a single table with
  the fewest seats that fit, random among equals), and the plan and the list
  are hidden until the guest switches back. The plan stays visible before any
  choice (the shared e2e tests pick a table right after the time). It needs
  `.booking-step > .booking-step-fields` (site-kit 0.8), `.booking-table-list` and the `data-option` on its
  buttons.
- `planLens.ts` (+ `plan-lens.css`): a round lens that follows the mouse over the
  2D or 3D plan and shows a 2.2 times larger copy of it. Mouse only. It needs
  `.f3d-scene` and `.floor-svg-frame`.

- `planZoom.ts` (+ `plan-zoom.css`): "+" and "-" buttons on the plan for mobile
  (700 px and narrower, or a touch screen). 2D: the SVG gets bigger in a scroll
  box; 3D: the scene is scaled around the middle and an up and down drag moves
  it. It sets `--plan-zoom` and `data-plan-zoom` on `.floor-wrap`. It needs
  `.floor-wrap`, `.floor-svg-frame` and `.f3d-scene`.

When site-kit has its own "any table" choice, magnifier and zoom, delete the
modules, their tests, the CSS files and the calls in `SiteLayout.jsx`.

- `bookingFlow.ts`: the booking goes section by section. A click on a date or on
  plus and minus for the number of people rolls the page to "Välj tid", a click
  on a time rolls to "Välj ert bord", and "Välj bord själv" rolls to the plan.
  It uses `src/anar/lib/stepGuide.ts` (the same engine as the catering form).
  It finds the parts by the number in the heading (`.step-no`), and needs
  `form.booking`, `.date-tile`, `.party-btn` and `.booking-times`.
- `tableWarning.ts` (+ `plan-warning.css`): a table that cannot be booked gives
  an amber warning with a triangle and the line "Välj ett bord som lyser." after
  the kit's own reason (`p.table-info`), rolled into view if it is off screen.
- `planText.ts` (+ `plan-text.css`): readable table numbers and seats in the 2D plan, also for low vision. It measures the screen
  pixels per unit of each plan (`--plan-k` on the SVG) so that the CSS can give the text a minimum size on the screen (number
  15 px, seats 11 px) however small the plan is drawn. The CSS also covers the 3D labels. It needs `.floor-svg` and the
  kit's classes `.floor-svg-table-label`, `.floor-svg-table-seats` and `.f3d-table-label`.

## Tenth bridge: the category rail on Beställ avhämtning (`chipRail.ts`)

- `chipRail.ts` (+ `order-chips.css`): the kit draws the categories as anchor links (`.chip-rail a.chip[href="#bestall-..."]`), so a
  click jumped hundreds of pixels in one frame. A plain click is now taken over and the page glides to the section with the site's
  own smooth scroll (`lib/glide.ts`, new `offset` option): the section lands just under the sticky rail, counted from the rail as it
  is (one or two rows high, header shown or hidden). The kit's own `onClick` (the active category) still runs, and `useHideOnScroll`
  keeps the header still during the glide. Ctrl, Cmd, Shift, Alt and the middle button go to the browser. On a desktop with a mouse
  (1001 px and up) the CSS also wraps the rail instead of clipping the last category, and gives the last section a minimum height so
  it can reach the rail (otherwise the page ended first and the category was never marked). It needs `.chip-rail`, `a.chip` and
  the sections' ids from the links. Remove it if the kit scrolls smoothly itself.

## Eleventh bridge: the welcome offer as a box over the whole screen (`offerModal.ts`)

- `offerModal.ts` (+ `welcome-offer.css`, which also gives the box the look of a light paper ticket with the font Plus Jakarta Sans, 2026-12-05): the kit's `OfferCard` ("10 % på din nästa beställning") is a corner card, and it lay on top
  of "Veckans erbjudande" (bottom right, and a sheet at the bottom on a phone). Now the open card is a box in the middle of the screen
  with a dark, blurred background that the guest can close (the cross, Escape, or a press on the background) or fill in. The kit's own
  logic is untouched: when it shows, on which pages, how often, what is remembered about the guest closing it (in the tab, not a cookie)
  and the counting of views. The bridge makes it a real modal: `role="dialog"`, `aria-modal`, focus on the box (and back where the guest
  was when it closes, and back to the box if the button pressed is replaced by "Koden är på väg!"), the rest of the page `inert` (also what
  is added to the page while it is open, such as Veckans erbjudande 1.2 s after the page), the page behind locked (`lib/pageScrollLock.ts`),
  and a press on the background acts as the close button. On a phone the kit first shows a small
  tab (`.offer-peek`); it is opened at once, once, before it is painted. NOT while the guest is in the middle of the booking (a press or
  keyboard focus in `.kit-panel` or `.hold-banner`): then the card is held back, hidden with `data-offer-hold` (the kit keeps it and turns
  it into its own tab or shows it again when the guest changes page, which the bridge notices and forgets the booking), because a box
  over the screen while a table is held (with a clock) is in the way, and so was the kit's corner card or tab (the shared e2e `home`
  spec found it covering the table picker). The look hangs on `data-offer-modal`, set by the bridge. It needs `aside.offer-card`,
  `offer-card--open`, `.offer-peek-open` and `.offer-close`. Remove it, with the CSS, when the kit has a "box over the screen" choice.
  When the guest closes the box without taking the code (the cross, Escape, a press on the background) it folds into a round button with
  the percent at the bottom left (`.offer-bubble`, owner 2026-12-05), and a press on it opens the box again. The kit has no way back after
  its own close (it remembers "closed" in the tab and never shows the card again), so the bridge stops the kit's close (a capture-phase click
  on `.offer-close` and a capture-phase Escape on `window`): the kit still thinks the card is open, the bridge hides the ticket
  (`data-offer-collapsed`) and puts the circle in the card. Nothing is stored in the browser. After the code is taken (`offer-card--done`)
  the cross and Escape go to the kit as before, and no circle follows. The kit's own tab `.offer-tab` (a page change without touching the
  form) has the same look and place; the bridge keeps the card folded when the kit draws it again. `--offer-bubble-lift` on `<html>` lifts
  the circle above Veckans erbjudande when that covers the corner (a phone). Needs `offer-card--done`, `.offer-stub-percent` and `.offer-tab`
  as well. A proper fix is a collapsed state (or a controlled `open`) in the kit's `OfferCard`; then remove this part.
