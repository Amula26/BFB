# Build From BASE — Design System Reference

This document summarises the canonical design-token architecture and reusable component system implemented in `src/styles/` and `src/components/`.

## 1. Design Tokens (`src/styles/tokens.css`)

All visual constants live in one `:root` declaration (no competing overrides or `!important` chains).

### Brand & Surface Colours

| Token | Value | Purpose |
|---|---|---|
| `--color-bg` | `#0F0F10` | Main page background |
| `--color-surface` | `#212121` | Primary surface |
| `--color-surface-2` | `#262626` | Secondary controls & hover surfaces |
| `--color-panel` | `#171719` | Booking, summary & footer panels |
| `--color-card-bg` | `linear-gradient(145deg, #1b1b1e, #141416)` | Product card surface |
| `--color-text` | `#F1F1F1` | Primary body & heading text |
| `--color-muted` | `#AAAAAA` | Secondary & helper copy |
| `--color-line` | `#303030` | Dividers & borders |
| `--color-brand` | `#E6122A` | Primary brand red |
| `--color-brand-hover` | `#C90F25` | Primary hover/pressed red |
| `--color-brand-soft` | `rgba(230, 18, 42, 0.14)` | Soft red tint for active states |
| `--color-amber` | `#E9C46A` | Secondary accent (demo notice, popular tag) |
| `--color-success` | `#75D6A5` | Confirmation state |
| `--color-focus` | `rgba(255, 83, 104, 0.35)` | Keyboard `:focus-visible` ring |

### Typography (`@fontsource-variable/inter`)

- **Family**: `'Inter Variable', Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
- **Mobile base**: `15px` body (`line-height: 1.55`), `14px` labels/controls, `12px` captions, `16px` input text (prevents mobile browser auto-zoom).
- **Responsive headings** (`min-width: 621px` progressive enhancement):
  - `--text-h1`: `30px` mobile → `clamp(36px, 4.6vw, 52px)` desktop
  - `--text-h2`: `24px` mobile → `clamp(28px, 3.2vw, 36px)` desktop
  - `--text-h3`: `18px` mobile → `20px` desktop

### Spacing & Breakpoints

- **Base rhythm**: `4px` unit (`--space-1` through `--space-16`).
- **Mobile-first container**: `--page-gutter: 16px` (`<= 620px`) → `24px` (`>= 621px`), max width `1120px`.
- **Breakpoints (`min-width`)**:
  - Base (`0px+`): Mobile layout (`320px–767px`), compact header + fixed solid bottom nav, single-column grids up to `620px`.
  - `380px+` / `460px+`: Proportionate header logo & About Me intro row adjustments.
  - `621px+`: Multi-column product (`2`-col) and 6D (`3`-col) grids and desktop typography scale.
  - `768px+`: Tablet & desktop navigation transition (3-column header grid, inline desktop nav, 2-column consulting booking layout, bottom nav hidden).
  - `960px+` / `1024px+`: 3-column product grid & 6-column horizontal 6D framework.
- **Touch targets & safe areas**: `--touch-target: 48px` on buttons, inputs, time slots, and mobile bottom nav; `env(safe-area-inset-bottom)` respected on bottom navigation and body bottom padding.

## 2. Reusable Components

- **Layout (`src/components/layout/`)**: `Header`, `DesktopNav`, `MobileBottomNav`, `SocialLinks`, `Footer`
- **UI Primitives (`src/components/ui/`)**: `Button` (`primary | secondary | quiet`, link or button), `StatusPill`, `FormField`, `Stepper` (`current | completed | upcoming`)
- **Domain Components**:
  - `HeroSection`, `ProductCard` (horizontal layout approved by product owner: icon on left, title → description → status on right), `SixDFramework`, `ConnectSection`
  - `BookingFlow`, `BookingSummary`, `TimeSlotSelector`
  - `CourseMetaPills`, `LessonCard` (non-interactive locked row state)
