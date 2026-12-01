# Owli design system

Measured from the public owli.pro render and stylesheet. All tokens live in [`src/design/tokens.css`](../src/design/tokens.css); public-page styles in [`src/design/public.css`](../src/design/public.css); workspace overrides in [`src/design/workspace.css`](../src/design/workspace.css).

## Verified (measured from the live site)

| Area | Value |
| --- | --- |
| Brand orange | `#FF4800` (also `hsl(18 100% 50%)`), 8% tint `#FF480014`, 20% tint `#FF480033` |
| Surface | `#121212` (`hsl(0 0% 7%)`); secondary `#1A1A1A`; muted `#262626` |
| Strokes | header `#FAFAFA24`; table/border `#434343`; arrows/inputs `#73726E` |
| Text | `#FAFAFA`; secondary `#9CA3AF`; tertiary `#94A3B8` |
| Data colours | green `#60D394`, red `#EF4444`, blue `#0A99FF`, cyan `#5EC7E1` |
| Fonts | Display **Bebas Neue** (stack `Bebas Neue Pro, Bebas Neue, Roboto Condensed`), body **Roboto**, mobile auth **Archivo** |
| Tracking | `0.02em` body |
| H1 | 96px / 1.08, uppercase, accent words orange (first word italic) |
| H2 | 40px / 1.2 Bebas |
| Nav | 76px sticky, `#141414cc` + blur, 1px `#FAFAFA24` bottom border, links 16px/600, gap 35px |
| Pills | full radius, 16px/600; header 35px tall, hero 40px, padding 0 24px |
| Layout | content max-width 1144px; sections 120px apart; hero 797px tall |
| Dark auth | card `#1C1C1C80`, radius 16, padding 40/48, max 544; inputs 46px, radius 8, border `#73726E`; primary button 48px, 20px/600, radius 8 |
| Light auth (`/m/*`) | page `#F3F2F2`, ink `#201E1D`, Archivo, square corners, button `#EC3013` 48px 14px/800 uppercase; accent text `#AE1800` |
| Logo | SVG wordmark with orange dot (`components/Logo.jsx`) |

| Hero | padding-top 128px (80px mobile), badge → 48px → H1 → 24px → paragraph (20px/25px) → 32px → buttons (18px gap); "SCROLL ↓" indicator at `top: 740px` (mobile `bottom: 24px`); mobile hero height auto + 128px bottom padding |
| Mobile | no hamburger: logo + CTA pill only; nav links are desktop-only (≥1024px); H1 56px |
| 404 | navy `#192B3F` page, logo, "404" 120px/120px, "Oops! Page not found", links "Return to Home" / "Open App"; unknown URLs redirect to `/404` |

Section positions on the landing page match the live page within about 1% at a 1024px viewport, and the mobile hero matches at 375px (676px tall).

The live site has no `/forgot-password` page (it redirects to its 404). This build keeps one because it has its own accounts and password reset.

## Not verified

- **The signed-in workspace.** It sits behind a login, so its layout, spacing and component styling could not be measured. It uses the verified colours, font and tracking above; its structure is still the earlier approximation. Replace `workspace.css` (and the workspace components) with the original design files when available.
- Feature-carousel motion and easing, hover states beyond the ones measured, and the mobile menu.
- The footer's legal text and copyright entity are set in `src/design/legal.js` — fill in your own.
- Terms of Use and Privacy Policy links are placeholders (`#`).
