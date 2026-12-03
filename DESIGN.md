# WSU Clubs — Design Guide (Direction A: "Weber Classic")

This is the visual standard for every page in this project. Match it exactly.
When building something new, copy the patterns from the reference code listed
at the bottom rather than inventing new styles.

The project is plain HTML, CSS and JavaScript (no framework, no build step).
All styles live in `styles.css`. Shared UI pieces (header, footer, cards, badges, event rows, stat tiles,
charts, dialogs) are functions in `js/ui.js`; each page script only composes them.

## Feel

Collegiate, editorial, trustworthy. Think university publication, not startup app:
serif headlines, generous whitespace, thin rules between sections, square-ish
corners, one strong brand color (WSU purple) used with restraint.

## Color tokens (defined on `:root` in `styles.css`)

Always use the CSS variables (`var(--color-brand)`, `var(--color-muted)`…).
Never hard-code new hex values anywhere else. Plain `white` is fine for text on
brand or ink backgrounds.

| Token | Hex | Use |
| --- | --- | --- |
| `--color-brand` | `#492365` | Weber State purple: header bar, primary buttons, links, accents, card top borders |
| `--color-brand-strong` | `#2E1540` | Hover state for brand buttons/links |
| `--color-ink` | `#1E1A22` | Main text, 2px section rules, footer background |
| `--color-body` | `#4A4450` | Paragraph / secondary text |
| `--color-muted` | `#6A6170` | Labels, captions, eyebrow text |
| `--color-canvas` / `--color-surface` | `#FFFFFF` | Page and card backgrounds |
| `--color-sand` | `#F4F1EE` | Warm bands: hero/page-title band, sidebars, selected filter, info boxes |
| `--color-placeholder` | `#EDE7E1` | Empty image slots |
| `--color-line` | `#E2DCD5` | 1px borders and row dividers |
| `--color-line-strong` | `#938980` | Input borders, secondary button borders, dashed placeholders (3:1 on white and sand) |
| `--color-ok` | `#1F6B45` | "Active" status |
| `--color-warn` | `#8A4B00` | "Pilot period" / needs-attention status |
| `--color-footer-text` | `#D9D3DE` | Footer text on the ink background |

## Themes and text size

Users pick Light, Dark or High contrast, and a text size (90/100/125/150%), from the header "Display" menu.
`js/prefs.js` sets `data-theme` and `data-text` on `<html>`; the token values for each theme are defined in
`styles.css`. Rules:

- Purple **text** (links, eyebrows, dates) uses `--color-brand-text`; purple **fills** (buttons, bars, top borders)
  use `--color-brand`. Dark mode lightens the text token and the fill token separately.
- The footer uses `--color-footer-bg`, never `--color-ink` (ink turns light in dark mode).
- Any new color pair must meet WCAG AA in all three themes: 4.5:1 for text, 3:1 for fills and input borders.
- No read-aloud and no color-blindness filters (decided). Never use color alone to carry meaning.

## Typography

Fonts are self-hosted in `fonts/` (no Google Fonts or other CDN calls) and loaded
with `@font-face` at the top of `styles.css`.

- **Headings — `var(--font-serif)` (Crimson Pro Variable), `font-weight: 600`, 700 for numerals.**
  - Page hero H1: `48px` on phones, `64px` from 640px up, `line-height: 1.02` (`.hero-title`)
  - Page title H1 (inner pages): `48px` / `52px` from 640px up
  - Section H2: `38px` on the home page (`.h2-home`), `32px` on detail views (`.h2-detail`)
  - Card title: `25px`, `line-height: 1.25` (`.card-title`)
  - Big numbers (event day, step numbers): serif, `font-weight: 700`, brand color
- **Body — `var(--font-sans)` (Public Sans Variable).** Body 15–17px, `line-height: 1.625`.
- **Eyebrow labels:** sans, `13–14px`, `font-weight: 700`, `text-transform: uppercase`,
  `letter-spacing: 0.12em–0.14em`, color brand (above titles, `.eyebrow`) or muted (card categories, `.card-category`).

## Layout

- Content container: `.container` — `max-width: 72rem; margin: 0 auto; padding: 0 24px`.
- **Header** (`.site-header`): full-width brand background, white text. Left: "Weber State" in serif
  26px bold over a "CLUBS & ORGANIZATIONS" eyebrow (12px, 0.14em tracking, 90% opacity). Right: nav links
  (white, 600 weight, 15px, underline on hover) + a white "Officer login" button with brand text.
  On phones (≤820px) the links and Display menu fold into a "Menu" dropdown; the signed-in name button stays visible
  (first name only). Desktop shows everything inline.
- **Hero / page title band** (`.hero`): sand background, `border-bottom: 1px solid var(--color-line)`,
  eyebrow + serif H1 + one short body-colored intro.
- **Section headings** sit on a rule: `border-bottom: 2px solid var(--color-ink)` with 8–12px bottom padding
  (`.section-head`, `.section-rule`), optional right-aligned "View all →" link in brand (`.link-more`).
- **Lists/rows** separated by `border-bottom: 1px solid var(--color-line)`, about 20px vertical padding.
  No boxes around rows.
- **Sidebar + content** (`.split`): `display: flex; flex-wrap: wrap`; sidebar `flex: 1 1 240px`,
  content `flex: 999 1 560px; min-width: 0` so it stacks on phones.
- **Card grids** (`.grid`): `grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 24px`.
- **Call-to-action band** (`.cta`): full-width brand background with a white serif heading.
- **Footer** (`.site-footer`): ink background, 14px text, university name left, contact right.
- Must work at 390px wide with no horizontal scroll.

## Phones

- Breakpoint: 820px. Use `.phone-only` / `.desktop-only` to swap controls.
- Long filter lists become a `<select>` on phones (`.phone-only`), with the button list kept for desktop. Both drive the same state.
- Wide tables scroll inside `.table-wrap`; the page itself never scrolls sideways.

## Components

- **Club card** (`.card`, built by `UI.clubCard()` in `js/ui.js`): white,
  `border: 1px solid var(--color-line); border-top: 4px solid var(--color-brand)`, no radius.
  Top: 16:9 club image. Body (`.card-body`, padding `18px 20px 22px`): muted uppercase category →
  serif name → body-colored blurb → status badge. Hover: soft shadow, title turns brand.
- **Club image** (`.club-image`, built by `UI.clubImage()`): placeholder background, centered outline
  "photo" icon (stroke width 1.6) + small 600-weight label ("Club image", "Cover image", "Logo").
  Variants: `card` (16:9), `cover` (224px tall, 288px from 640px up), `logo` (120px square,
  dashed line-strong border, overlapping the cover inside a 4px white frame).
  Always render the real image when the club has one, otherwise the placeholder.
- **Status badge** (`.status`, built by `UI.badge()` / `UI.statusBadge()`): 10px filled dot + 600-weight 14px text in
  ok / warn / muted. e.g. "● Active · Fall 2026". Not a pill.
- **Buttons** (`.btn`): `border-radius: 4px`, min height 44–56px, `font-weight: 700`.
  - Primary `.btn-primary`: brand background, white text, brand-strong on hover
  - Secondary `.btn-secondary`: 2px brand border, brand text, white background, sand on hover
  - Neutral `.btn-neutral`: 2px line-strong border
- **Inputs** (`.input`, `.input-lg`): 48–56px tall, `border-radius: 4px`,
  `border: 2px solid var(--color-line-strong)`, white background, 14–18px side padding.
- **Filter list (sidebar)** (`.filter`): buttons with a 4px left border; selected (`aria-pressed="true"`) =
  brand border + sand background + brand bold text; others transparent border, sand on hover.
- **Stat tiles** (`.tile`): `border: 1px solid var(--color-line); border-top: 4px solid var(--color-brand)`,
  22px padding, uppercase muted label, serif 30px value. A status tile uses the ok color on top (`.tile-ok`).
- **Event row** (`.event`): date block (brand: uppercase month 13–14px over serif bold day ~36–38px),
  title 18–19px 600 weight, details in body color.
- **Info box** (`.info-box`): sand background, 16px padding, 15px text.
- **Sign-in / profile option** (`.profile-option`): white, 1px line border, 4px brand top border.
- **Data table** (`.data-table`): uppercase muted headers on a 2px ink rule, rows on 1px line rules, numbers right-aligned
  with tabular figures. Wrap in `.table-wrap` so wide tables scroll inside their box on phones.
- **Chart** (`UI.columnChart()`): single series in brand purple, columns ≤24px wide with 4px rounded tops,
  hairline gridlines, the peak value labelled, hover tooltip on every bar. Every chart has a table or CSV export
  showing the same numbers. One y-axis only.

- **Confirmation box** (`.confirm-box` + `UI.definitionList()`): shown before anything is written to Google or sent;
  lists what, where, from whom, and the Google access requested.
- **Drawer** (`dialog.dlg-drawer`): right-side panel for notifications and activity; 4px brand top border.
- **Club card actions**: the card title is a button stretched over the card (`.card-open`); secondary actions such as
  "Message officers" (`.card-message`) sit above it. Never nest buttons.

## Rules

- Use only the tokens above; add a new token to `:root` in `styles.css` if truly needed.
- Corners: 4px on buttons and inputs; cards and panels have **no** radius. Nothing is fully rounded.
- Accent through **top borders** (4px brand), never left-border cards or gradients. Unread or selected items use the sand background.
  (The sidebar filter list's left border is a selection marker, not a card accent.)
- Icons: simple inline stroke SVGs with `aria-hidden="true"`. No emoji.
- Accessibility: real `<button>`/`<a>`/`<label>`, touch targets ≥44px, `:focus-visible`
  outline is set globally, text contrast ≥4.5:1, `aria-label` on image placeholders.
- Unknown facts are bracketed placeholders like `[WSUSA contact email]`; never invent them in markup.
  Generated demo data lives only in `data/mock.js`, and any page that shows it displays the demo notice.
- The student government office is always called **WSUSA**.

## Reference code (copy these patterns)

- `styles.css`: tokens, fonts, and every component class above
- `js/ui.js`: header/footer, demo notice, sign-in and club dialogs, cards, badges, event rows, tiles, charts, CSV
- `js/auth.js`: demo sign-in and the permission ladder (the only place permissions are defined)
- `index.html` + `js/home.js`: hero with search and "Events coming up", sidebar directory (12 per page), CTA band
- `events.html` + `js/events.js`: page title band, sidebar filters, events grouped by day
- `dashboard.html` + `js/dashboard.js`: personal view, leader link cards, advisor/admin view-only club reports, settings form
- `officer.html` + `js/officer.js`: Officer Hub (student leaders only), forms, Google demo screens, print/PDF
- `js/club-report.js`: club overview tiles + chart, attendance table, leadership table, attendance CSV (shared by hub and reports)
- `js/store.js` / `js/prefs.js`: demo storage and display preferences
- `js/google.js` / `js/google-config.js`: Google sign-in, Calendar and Chat (demo fallback)
- `network.html` + `js/network.js`, `messages.html` + `js/messages.js`, `start-a-club.html` + `js/start.js`
- `club.html` + `js/club.js` (full club page from `UI.clubView()`), `checkin.html` + `js/checkin.js` (check-in card), `help.html` + `js/help.js` (FAQ with `<details>`)
- `js/tour.js`: guided tour card (Demo mode)
