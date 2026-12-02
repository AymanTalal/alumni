# Design and theme

**[../BRAND.md](../BRAND.md)** is the source of truth for colors, fonts and voice (name, promise, color roles, type, shape, voice, logo); `app/globals.css` must match it. **[../DESIGN.md](../DESIGN.md)** decides how pages are built (layout, spacing, table, empty state, forms, shared components), taking one part each from three references in [references/](references/README.md): shadcn/ui, Stripe, Linear. Colors only via tokens — no hard-coded color in any page or view.

| Before | After |
|---|---|
| ![The homepage a vague prompt produced](design/before.png) | ![The IU Alumni homepage](design/after.png) |
| A vague prompt ("Design my homepage"). | Built from BRAND.md and DESIGN.md. |

Path: a brand kit (BRAND.md) fixed name, promise, colors, type and voice once → DESIGN.md took one part from each reference → every page was redesigned against those two files → a merge pass made it one system (one name, one wording, shared components, at most one primary button per view).

## Tokens

Colors come from the İstanbul Üniversitesi logo (`public/logo.png`). All tokens are in the `@theme` block at the top of `app/globals.css`; Tailwind 4 turns each into utilities (`--color-primary` → `bg-primary`, `text-primary`; `--radius-card` → `rounded-card`; `--shadow-card` → `shadow-card`). **To change the theme, edit the values there.**

| Token | Value | Used for |
|---|---|---|
| `--color-primary` | `#00733e` (logo green) | Buttons, links, focus ring, active navigation item (white text ≈ 6:1) |
| `--color-primary-hover` | `#005c32` | Hover / pressed |
| `--color-accent` | `#fdd525` (logo yellow) | Small highlights only: thin lines at the top of header/footer and above band titles, "pending" badge, "New" chip, a card's top strip on hover |
| `--color-canvas`, `--color-surface`, `--color-subtle`, `--color-border` | light grays, white | Page background, cards and tables, table headers, borders |
| `--color-ink`, `--color-muted` | near-black, gray | Main / secondary text (both > 4.5:1 on white) |
| `--color-danger` | `#b42318` | Delete / Remove, error messages, "rejected" badge |
| `--radius-card`, `--radius-control`, `--shadow-card`, `--shadow-card-hover` | `1rem`, `0.625rem`, light shadow, deeper on hover | Cards and controls; a clickable card under the pointer |
| `--color-action-tint` | mix of `--color-action` and the page background | Light green band behind one homepage section |
| `--color-paper`, `--color-action` | aliases of `--color-canvas`, `--color-primary` | BRAND.md role names for `var(--…)` |

## Shared pieces and accessibility

- Pages and views never repeat long class lists: use `lib/views/ui/` — `PageBand` (every page; `Hero` on the homepage), `Panel`, `DetailHeader`, `LinkCard` grids, `Table`, `EmptyState` (with illustration), `Field` / `Input` / `Select` / `FormMessage`, `Button` / `ButtonLink`, `Chip`, `Avatar`, `StatusBadge` (Pending yellow, Accepted green, Rejected red), `SiteHeader`, `SiteFooter` (file list: [architecture.md](architecture.md#folders); usage: DESIGN.md §6 and §9).
- Every input has a label; buttons are real `<button>`s; errors use `role="alert"`; the current nav link has `aria-current="page"`; every link/button has a visible keyboard focus ring (green, white on green bands); tables scroll inside their card on narrow screens (no sideways page scroll).
