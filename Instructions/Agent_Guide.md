# Build From BASE — Design System, Product Architecture & AI Agent Build Guide

**Document type:** Product design and implementation specification  
**Product:** Build From BASE (BFB)  
**Platform:** Mobile-first responsive web application / PWA-ready foundation  
**Status:** Working specification based on the current `BFF_products_consulting.html` prototype and decisions recorded in this project  
**Primary implementation principle:** Preserve the approved product, content and visual identity. Improve structure and usability without redesigning unrelated areas.

---

## 1. Product vision

Build From BASE is a free, approachable digital product and design education platform. It helps people understand how digital products are researched, designed and built, while also presenting the founder's products and offering one-to-one consulting.

The experience should feel:

- **Clear:** users understand what the platform offers and what to do next.
- **Practical:** learning is connected to real product-building work.
- **Open:** public learning content is accessible without forcing account creation.
- **Trustworthy:** no misleading claims about bookings, payments, availability or data collection.
- **Focused:** the interface supports the content rather than competing with it.
- **Mobile-first:** phone layouts are designed intentionally, not produced by shrinking desktop layouts.

### Product principles

1. Clarity before decoration.
2. Content hierarchy before visual effects.
3. Mobile usability before desktop optimisation.
4. Accessible interaction before visual cleverness.
5. Consistent reusable components before one-off CSS.
6. Honest product states and transparent limitations.
7. Preserve approved content and brand assets unless a change is explicitly requested.

---

## 2. Product scope and information architecture

### 2.1 Current public-facing sections

The current prototype contains these primary destinations:

| Destination | Purpose | Key content / behaviour |
|---|---|---|
| Home / Our Products | Introduce BFB and showcase products | Hero, trust/value points, product cards, supporting sections and calls to action |
| Consulting | Let visitors understand and begin a one-to-one consultation booking | Multi-step booking flow |
| Free Course | Present the learning curriculum | 17 lessons, documented topics and planned practical workbooks; lessons currently marked as coming soon |
| About Me | Introduce the founder and explain the motivation behind BFB | Founder statement, portrait, background and related content |
| Booking confirmation | Confirm a completed prototype booking | Reference and booking summary; explicitly labelled demo |

The Products content is part of the Home / Our Products experience. Do not invent a separate Products route unless the product owner explicitly requests it.

### 2.2 Suggested route model

Use clear route semantics even if the first implementation remains a single-page application:

- `/` — Home / Our Products
- `/consulting` — Consulting and booking entry
- `/courses` — Free Course
- `/about` — About Me
- `/booking/success` — Booking confirmation

If the current hosting or framework makes client-side routing impractical, retain the existing page-state approach but keep navigation and page rendering separated cleanly. Do not introduce a router dependency without a reason.

### 2.3 Navigation model

**Desktop**
- Brand mark on the left.
- Primary navigation centred or aligned according to the approved header composition.
- Social links and any approved utility action on the right.
- Social links: YouTube and Instagram using official recognisable brand marks and the supplied URLs.
- Active page state must be visible and accessible.

**Mobile**
- Compact header with the brand mark on the left and social icons on the right, matching the approved mobile reference.
- Keep the header controls within the safe viewport width. Never allow the social group to overlap the logo.
- Use a bottom navigation for the core destinations where that is part of the current approved design. The current project direction includes Home / Our Products, Consulting and Free Course. About Me should remain reachable from the navigation or a clear contextual link; do not silently remove it.
- Respect bottom safe-area insets and ensure page content is not hidden behind fixed navigation.
- Do not duplicate navigation controls unnecessarily.

**Social destinations**
- YouTube: https://www.youtube.com/channel/UCXlSJnuCtvwEnmYyy7OXfKg
- Instagram: https://www.instagram.com/buildfrombase
- Open external social destinations in a new tab/window with appropriate `rel="noopener noreferrer"`.

---

## 3. Brand identity

### 3.1 Brand personality

BFB should feel contemporary, practical, independent, thoughtful and welcoming. Avoid a corporate SaaS look, excessive gradients, ornamental glass effects or a generic template appearance.

### 3.2 Core colour tokens

Use these as the canonical tokens. Do not introduce alternate reds or amber shades in isolated components without updating the token system and checking contrast.

| Token | Value | Intended use |
|---|---|---|
| `color.bg` | `#0F0F10` | Main page background |
| `color.surface` | `#212121` | Cards and primary surfaces |
| `color.surface-2` | `#262626` | Secondary surfaces and controls |
| `color.panel` | `#171719` | Elevated/differentiated panels |
| `color.text` | `#F1F1F1` | Primary text |
| `color.muted` | `#AAAAAA` | Secondary text |
| `color.line` | `#303030` | Borders and separators |
| `color.brand-red` | `#E6122A` | Primary brand action and emphasis |
| `color.brand-red-hover` | `#C90F25` | Hover/pressed emphasis |
| `color.brand-red-soft` | `rgba(230,18,42,.14)` | Subtle brand backgrounds |
| `color.highlight` | `#E6122A` | Brand emphasis; avoid a second competing red |
| `color.amber` | `#E9C46A` | Secondary accent, use sparingly |
| `color.success` | `#75D6A5` | Success state only |
| `color.focus` | `rgba(255,83,104,.35)` | Visible keyboard focus ring |

**Rules**
- Keep the dark base and red identity.
- Use amber as a supporting accent, not as a second primary colour.
- Do not communicate status through colour alone; pair it with text or an icon.
- Check text/background contrast, especially muted text on dark surfaces.
- Avoid changing the brand red in individual CSS patches. Update the token once and propagate it.

### 3.3 Typography

The existing prototype uses **Inter**, with system sans-serif fallbacks. Retain Inter unless a deliberate, approved brand typography change is made.

Use a restrained responsive type scale. Values below are target design tokens, not a requirement to force every element to the same size.

| Token | Desktop target | Mobile target | Use |
|---|---:|---:|---|
| `type.display` | 48–64px | 32–40px | Main hero headline only |
| `type.h1` | 42–58px | 28–34px | Page title |
| `type.h2` | 28–38px | 22–28px | Major section heading |
| `type.h3` | 18–23px | 17–20px | Card / subsection heading |
| `type.body-lg` | 17–18px | 15–16px | Lead paragraph |
| `type.body` | 15–16px | 14–16px | Main content |
| `type.label` | 13–14px | 13–14px | Form labels and controls |
| `type.caption` | 12–13px | 12–13px | Helper text and metadata |
| `type.eyebrow` | 10–11px | 10–11px | Short uppercase section marker |

**Typography rules**
- Use a consistent line-height: approximately 1.05–1.15 for display headings, 1.2–1.35 for section headings and 1.45–1.65 for body text.
- Use negative letter spacing only on large headings; do not over-tighten small text.
- Avoid oversized headings on mobile. A phone page should not begin with a headline that consumes most of the first viewport.
- Do not reduce body text below 14px for ordinary reading. Caption text may be 12px where genuinely secondary.
- Preserve readable line lengths. On mobile, avoid long full-width paragraphs.
- Use font weight intentionally: 400 regular, 500 medium, 600 semibold, 700 bold, 800 extra-bold. Do not make every element bold.

---

## 4. Layout and spacing system

### 4.1 Spacing scale

Use a 4px base unit and an 8px rhythm for common layout decisions.

| Token | Value |
|---|---:|
| `space.1` | 4px |
| `space.2` | 8px |
| `space.3` | 12px |
| `space.4` | 16px |
| `space.5` | 20px |
| `space.6` | 24px |
| `space.8` | 32px |
| `space.10` | 40px |
| `space.12` | 48px |
| `space.16` | 64px |

Avoid arbitrary values scattered through CSS. If a repeated spacing need emerges, add a token rather than a one-off value.

### 4.2 Responsive container

- Mobile horizontal page padding: 16px as the default; use 20px only where the composition needs more breathing room.
- Tablet: approximately 24px.
- Desktop: 24px outer gutter with a centred content max-width around 1120px, matching the current prototype.
- Avoid fixed widths that cause horizontal scrolling.
- Use `minmax(0, 1fr)` for flexible grid columns to prevent content overflow.
- Use `max-width` on long text blocks to preserve comfortable reading width.

### 4.3 Breakpoint strategy

Use content-driven breakpoints, not device-name assumptions.

Suggested working breakpoints:
- Small phone: `max-width: 360px`
- Phone: `max-width: 620px`
- Tablet / compact layout: `max-width: 850px`
- Desktop: above 850px

The exact breakpoint may be adjusted after testing. A breakpoint must be justified by a real layout transition, not added just to patch one element.

### 4.4 Mobile-first implementation rule

Write base styles for narrow screens first. Add `min-width` enhancements for larger screens where practical. If the current CSS is desktop-first, refactor carefully in small, verifiable steps; do not append endless override layers.

---

## 5. Component system

Build reusable components and variants. A component should have one clear responsibility and consistent behaviour across pages.

### 5.1 Header

**Anatomy**
- Brand logo.
- Primary navigation (desktop).
- Social icon links.
- Mobile menu or bottom navigation, according to the approved current pattern.

**Requirements**
- Stable height and alignment.
- Logo must never be obscured by social controls.
- Social buttons must have clear accessible names such as “Visit BFB on YouTube”.
- Icons must remain recognisable at small sizes.
- Use a visible focus state.
- Header should not cause layout shift while scrolling.
- Avoid excessive blur or transparency that harms text contrast.

### 5.2 Buttons

Variants:
- Primary: brand red background, white text.
- Secondary: surface background, visible border.
- Quiet / tertiary: transparent background, text emphasis.
- Disabled: visibly disabled and non-interactive.

Requirements:
- Mobile touch target: aim for 48×48px minimum.
- Button text should be concise and action-oriented.
- Keep button heights and radii consistent.
- Provide hover, focus-visible, pressed and disabled states.
- Do not use a button for navigation when a semantic link is appropriate.

### 5.3 Cards

Variants:
- Product card.
- Course lesson card.
- Booking summary card.
- Informational panel.

Shared rules:
- Use the same surface, border and radius tokens.
- Keep internal padding consistent.
- Use clear title → description → metadata/status hierarchy.
- Avoid excessive nested cards.
- Cards must adapt to content; do not set fixed heights unless required by a specific visual grid.
- Preserve the approved **vertical product-card composition**: artwork at the top, product name, description and status below. Do not convert it to horizontal cards without explicit approval.

### 5.4 Form controls

- Labels must remain visible; do not rely on placeholder text as the only label.
- Use a clear focus border/ring.
- Inputs must have sufficient height and padding.
- Use appropriate input types (`email`, `date`, `url`, etc.).
- Error messages must be adjacent to the field and explain how to fix the issue.
- Preserve entered data when moving between booking steps.
- On mobile, avoid controls wider than their parent or overflowing the card.
- Native date controls should remain usable on Android; do not replace them with a custom calendar unless there is a clear requirement.

### 5.5 Status and helper text

Use explicit wording:
- “Coming soon” for unavailable course lessons.
- “Selected” or a clear selected style for selected time slots.
- “Demo” or “Prototype” for simulated booking/payment.
- Never imply a real booking, live availability or payment when the system does not provide it.

---

## 6. Page-level UI direction

### 6.1 Home / Our Products

**Purpose:** Explain BFB quickly and present its products.

**Content structure**
1. Header.
2. Hero headline and supporting message.
3. Trust/value points.
4. Hero visual.
5. Existing supporting homepage sections.
6. Product card collection.
7. Footer / social connection where currently present.

**Hero direction**
- On mobile, prioritise the message and keep the visual proportionate.
- Do not let the hero image force an oversized first screen.
- Maintain a clear relationship between headline, trust points and image.
- Avoid crowding the header or hero with too many controls.

**Product cards**
- Preserve existing card content, images, order and vertical structure.
- Artwork appears first.
- Product title follows.
- Description follows title.
- Development status appears as a secondary status.
- Keep cards consistent in width and visual rhythm.
- On mobile, use a single column unless the content remains genuinely readable in two columns.
- Do not rewrite product descriptions or change product identity without approval.

### 6.2 Consulting and booking

**Purpose:** Allow a visitor to understand the one-to-one session and complete the booking flow.

**Current prototype flow**
1. Choose date and time.
2. Enter details.
3. Review and payment (demo).
4. Demo confirmation.

**Step 1 — Choose time**
- Use a compact, clearly labelled three-step progress indicator.
- On narrow phones, each step should remain legible without wrapping into awkward lines.
- Step labels may be shortened to “Choose time”, “Details”, and “Payment”.
- Use numbered circles with clear current, completed and upcoming states.
- Date field must be labelled.
- Time slots should be easy to scan and tap.
- Disabled slots must have a clear disabled state.
- Continue button should be full-width on mobile when it is the primary action.
- Keep helper text visually secondary but readable.

**Step 2 — Details**
- Group related fields.
- Keep labels above controls.
- Avoid an overly dense wall of fields.
- Use concise helper text.
- Keep optional fields explicitly marked optional.
- Preserve the form values when navigating backward or forward.

**Step 3 — Review and payment**
- Show a concise summary of date, time, session format and fee.
- State clearly that payment is simulated in the prototype.
- Do not add a real payment gateway or claim a real transaction occurred without explicit product and backend approval.

**Confirmation**
- Show a clear success state.
- Label it as a demo confirmation.
- Show the reference and relevant booking details.
- Provide a clear route back to Home and a way to start another demo booking.

**Important prototype limitation**
The current HTML uses mock availability and simulated payment. It does not create a real appointment, collect payment or reserve a live calendar slot. Maintain this transparency until a real scheduling/payment backend is implemented.

### 6.3 Free Course

**Purpose:** Preview the learning path and communicate the platform's educational value.

**Current content facts**
- 17 lessons.
- 245 documented topics (the current page calculates the topic total from the curriculum data).
- 17 practical workbooks planned.
- Lessons are currently shown as “Coming soon” / locked.

**UI direction**
- Clear page title and short explanation.
- Compact metadata pills.
- A readable lesson list with lesson number, title, topic summary and status.
- On mobile, avoid oversized lesson rows and excessive padding.
- Keep lesson titles readable and allow natural wrapping.
- Do not make locked lessons look like active interactive controls.
- If a lesson is unavailable, communicate that clearly.
- Do not invent lesson content or change the curriculum structure without approval.

### 6.4 About Me

**Purpose:** Build trust by introducing the founder and the motivation behind BFB.

**UI direction**
- This is a dedicated page, not a section embedded in the homepage.
- Preserve the existing founder statement, portrait and biography content.
- Use a balanced image/text layout on desktop.
- On mobile, stack content in a deliberate reading order.
- Do not crop or retouch the founder portrait without permission.
- Maintain a human, editorial tone rather than a corporate profile template.

---

## 7. Mobile UX and accessibility requirements

Treat mobile as the primary product environment.

### 7.1 Touch and interaction

- Aim for at least 48×48px interactive targets.
- Maintain enough space between adjacent controls to prevent accidental taps.
- Do not place essential actions too close to screen edges.
- Avoid hover-only interactions.
- Make selected, active, disabled and error states visually distinct.
- Keep keyboard focus visible for users using external keyboards or assistive technology.

### 7.2 Reading and layout

- Ordinary body text should generally be 14–16px.
- Do not shrink all typography to solve a spacing problem.
- Reduce unnecessary padding, oversized headings and decorative gaps before reducing body text.
- Keep important content within the first screen where appropriate, but do not compress the entire page into one viewport.
- Ensure fixed headers and bottom navigation do not cover content.
- Respect `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` where relevant.

### 7.3 Accessibility

- Use semantic HTML: `header`, `nav`, `main`, `section`, `footer`, `button`, `a`, `label`, `input`.
- Give icon-only buttons accessible names.
- Provide meaningful alt text for informative images; use empty alt text for purely decorative imagery.
- Maintain sufficient colour contrast.
- Do not use colour alone to indicate state.
- Support keyboard navigation.
- Use `aria-current="page"` for the current navigation link where appropriate.
- Use `aria-expanded` for expandable navigation and disclosure controls.
- Announce important booking errors and confirmation states accessibly.
- Respect reduced-motion preferences with `prefers-reduced-motion`.

---

## 8. Design tokens and CSS architecture

Centralise design tokens in one canonical location. Avoid multiple conflicting `:root` definitions and repeated `!important` overrides.

Suggested token structure:

```css
:root {
  /* Brand and surfaces */
  --color-bg: #0F0F10;
  --color-surface: #212121;
  --color-surface-2: #262626;
  --color-panel: #171719;
  --color-text: #F1F1F1;
  --color-muted: #AAAAAA;
  --color-line: #303030;
  --color-brand: #E6122A;
  --color-brand-hover: #C90F25;
  --color-brand-soft: rgba(230, 18, 42, .14);
  --color-amber: #E9C46A;
  --color-success: #75D6A5;

  /* Typography */
  --font-family-base: Inter, ui-sans-serif, system-ui, sans-serif;
  --text-caption: 12px;
  --text-label: 14px;
  --text-body: 16px;
  --text-body-large: 18px;
  --text-h3: 20px;
  --text-h2: 28px;
  --text-h1: 36px;

  /* Spacing */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  /* Shape and layout */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --content-max: 1120px;
  --page-gutter: 16px;

  /* Interaction */
  --focus-ring: 0 0 0 3px rgba(255, 83, 104, .35);
  --touch-target: 48px;
}
```

These tokens should be adapted to responsive values with `clamp()` or media queries where appropriate. Do not duplicate tokens in multiple style blocks.

### CSS organisation

Organise styles in this order:
1. Reset and base styles.
2. Design tokens.
3. Typography.
4. Layout primitives and containers.
5. Shared components.
6. Page-specific components.
7. Responsive rules.
8. Accessibility and motion preferences.

Avoid:
- Repeated append-only style blocks.
- Contradictory selectors.
- Excessive specificity.
- Blanket `!important`.
- Styling based on fragile DOM position.
- Inline styles for reusable components.
- Fixed heights on content cards.
- Desktop-only assumptions in base styles.

---

## 9. Front-end architecture

### 9.1 Recommended separation of concerns

Keep these layers separate:

**A. Content/data**
- Product names, descriptions, artwork references and status.
- Course lesson data and topics.
- Navigation definitions.
- Consulting form labels and available options.
- Founder/about content.
- Social destinations.

**B. UI components**
- Header and navigation.
- Footer.
- Buttons and links.
- Product cards.
- Course lesson cards.
- Form fields.
- Stepper/progress indicator.
- Booking summary.
- Status labels.
- Confirmation panel.

**C. Page composition**
- Home.
- Consulting.
- Free Course.
- About Me.
- Booking confirmation.

**D. Application state**
- Current route/page.
- Mobile navigation open/closed.
- Current booking step.
- Booking form values.
- Selected date and time.
- Expanded lesson state, if lessons become available.

**E. Services/integrations**
- Future calendar availability service.
- Future payment service.
- Future booking persistence.
- Future analytics only if explicitly approved and disclosed.

### 9.2 State and navigation rules

- Keep route state separate from form state.
- Preserve booking form data when moving between steps.
- Reset booking state only when the user intentionally starts a new booking.
- Page navigation should reset scroll to the top unless the action is an in-page anchor.
- Do not trigger smooth scrolling when switching between pages.
- In-page anchors may use smooth scrolling, except when reduced motion is requested.
- Avoid full-page re-rendering for every small input interaction if it causes focus loss, scroll jumps or layout shifts.
- Use stable keys/identifiers for repeated list items.
- Do not store sensitive form details in local storage without a reviewed privacy and security requirement.

### 9.3 Progressive enhancement

The public learning and product information should remain readable even if optional JavaScript behaviour fails. Navigation and essential content should not depend on decorative scripts.

---

## 10. Privacy, trust and product integrity

The project direction is a public learning platform with no forced login and no unnecessary data collection.

- Do not add account creation, tracking, visitor counters or analytics without explicit approval.
- Do not claim “no data collection” if a new integration starts collecting data; disclose and review it first.
- Avoid collecting personal details unless needed for the requested booking flow.
- Do not persist booking data without a clear reason, consent and privacy review.
- The current booking prototype is simulated. Never represent it as a real booking.
- A future live booking system must explain what data is collected, why it is needed, how it is stored and who processes it.
- External links must be clear and trustworthy.

---

## 11. Performance and responsive quality

- Optimise image dimensions and formats for the actual rendered size.
- Avoid loading enormous hero assets at full resolution on small screens where a smaller responsive asset is available.
- Reserve image dimensions or aspect ratios to reduce layout shift.
- Lazy-load below-the-fold images where appropriate.
- Avoid unnecessary animation and large blur/filter effects on mobile.
- Keep motion subtle and brief.
- Honour `prefers-reduced-motion`.
- Prevent horizontal overflow at 320px, 360px, 375px, 390px, 412px and tablet widths.
- Test with Android Chrome and at least one desktop browser.
- Check both portrait and landscape phone orientations.

---

## 12. AI agent operating instructions

The following instructions are intended to be copied into the coding agent's project instructions.

### Role

You are the senior product designer and front-end engineer responsible for implementing Build From BASE. Your job is to improve the product while protecting the existing approved design, content, assets and behaviour.

### Non-negotiable rules

1. **Inspect before editing.** Read the current project files, understand the component/page structure and identify the source of the issue before changing code.
2. **Use this document as the design-system source of truth.**
3. **Do not rebuild the application from scratch** when a targeted change is sufficient.
4. **Do not change unrelated sections.** Keep each change scoped to the user's request.
5. **Preserve approved content verbatim** unless the user explicitly asks for copy changes.
6. **Preserve existing product-card structure:** artwork → title → description → status.
7. **Preserve brand colours, logo, product artwork and founder imagery.**
8. **Mobile-first means redesigning layout behaviour**, not simply reducing every font and component.
9. **Do not append another layer of CSS overrides as the default fix.** Find and correct the canonical selector or component style. Remove obsolete conflicting rules when safe.
10. **Do not add new dependencies, frameworks, services or backend systems** without explaining why and receiving approval when the change affects project scope.
11. **Do not fabricate functionality.** Mock booking availability and demo payment must remain explicitly labelled until real integrations exist.
12. **Do not claim a test was performed unless it was actually run.**

### Required implementation workflow

For every task:

**Step 1 — Understand**
- Identify the exact file and current version.
- Inspect the relevant page, component, styles and event handlers.
- Review the user's screenshot/reference if supplied.
- Identify existing constraints and approved behaviour.

**Step 2 — Plan**
- State internally which components and files need to change.
- Identify what must remain unchanged.
- Prefer the smallest robust implementation.

**Step 3 — Implement**
- Reuse existing components and tokens.
- Make mobile layout the default.
- Add desktop enhancements progressively.
- Use semantic and accessible markup.
- Avoid fragile selectors and repeated overrides.

**Step 4 — Validate**
- Run syntax checks.
- Check for missing assets and broken links where feasible.
- Check responsive widths: 320, 360, 375, 390, 412, 768 and 1280px.
- Check keyboard focus and touch target sizes.
- Test booking progression, back navigation, validation, selected slot state and confirmation.
- Confirm that content and unrelated page structure did not change.
- If browser/device testing is unavailable, say so clearly.

**Step 5 — Report**
- Summarise exactly what changed.
- State what was tested and what was not tested.
- Provide the updated file or commit reference.
- Do not claim “fully responsive” or “perfect” based only on syntax validation.

### Screenshot fidelity protocol

When a user provides a screenshot:
1. Determine the viewport dimensions and visible alignment.
2. Compare the screenshot with the current rendered layout.
3. Identify the actual element that is misplaced or oversized.
4. Measure relative alignment and spacing rather than guessing.
5. Change only the relevant layout rules.
6. Verify the result at the same viewport dimensions.
7. Do not move a different element or alter desktop behaviour unless requested.

### CSS maintenance protocol

- Search for all existing definitions of a selector before modifying it.
- Check cascade order and specificity.
- Avoid adding duplicate `@media` blocks when the existing responsive rule can be corrected.
- Avoid `!important` except for a documented third-party override that cannot otherwise be controlled.
- Keep one source of truth for every token.
- Delete superseded rules only after confirming they are not relied upon elsewhere.
- Do not minify or reformat the entire large HTML file for a small visual fix.

### Design decision protocol

When a requirement is ambiguous:
- Prefer the current approved design and the least disruptive interpretation.
- Ask one focused question only if implementation cannot safely proceed.
- Do not invent new product features or change the information architecture.
- Explain meaningful trade-offs before implementing a major change.

---

## 13. Definition of done

A feature or visual refinement is complete only when all applicable checks pass:

### Visual
- [ ] Uses canonical BFB colour and typography tokens.
- [ ] Matches the approved component structure.
- [ ] Has consistent spacing and alignment.
- [ ] No clipping, overlap or unintended wrapping.
- [ ] Works at narrow phone widths and larger screens.
- [ ] Desktop layout remains intact unless intentionally changed.

### Interaction
- [ ] Controls have clear default, hover, focus, active and disabled states.
- [ ] Touch targets are comfortably usable.
- [ ] Navigation works and active state is correct.
- [ ] Forms preserve state and provide useful validation.
- [ ] No unexpected scroll jumps or layout shifts.

### Accessibility
- [ ] Semantic HTML is used.
- [ ] Keyboard focus is visible.
- [ ] Icon-only controls have accessible names.
- [ ] Text contrast is adequate.
- [ ] Status is not communicated by colour alone.
- [ ] Reduced-motion preference is respected.

### Engineering
- [ ] No JavaScript syntax errors.
- [ ] No console errors in browser testing.
- [ ] No broken assets or links.
- [ ] No horizontal overflow.
- [ ] No unnecessary CSS duplication.
- [ ] Unrelated content and behaviour are preserved.

### Product integrity
- [ ] No unapproved data collection or login requirement.
- [ ] No false claims about live booking or payment.
- [ ] Prototype states are labelled honestly.
- [ ] User-provided content and assets are preserved.

---

## 14. Known implementation facts and items requiring confirmation

This document is grounded in the current project prototype and the decisions recorded during its development. The following facts are visible in the current HTML or established in the project:

- The visual foundation is a dark interface with Inter typography.
- Core brand colours include `#E6122A` red and `#E9C46A` amber.
- The content max-width token is currently 1120px.
- The current booking flow has three steps: date/time, details, and payment review.
- Booking availability and payment are mock/demo behaviour, not live integrations.
- The course currently presents 17 lessons, 245 documented topics and 17 planned workbooks.
- Course lessons are currently represented as coming soon/locked.
- About Me is a dedicated page.
- The homepage product cards should retain their vertical artwork/title/description/status composition.
- YouTube and Instagram are the official social destinations supplied above.

The following are **future architecture recommendations**, not claims about features already implemented:
- Production routing.
- Real calendar availability.
- Real payment processing.
- Persistent booking storage.
- Authentication or learner progress tracking.
- Analytics or third-party tracking.
- A production backend/API.

Do not implement these future capabilities without an explicit product decision, privacy review and technical plan.

---

## 15. Final direction

Build From BASE should feel like a carefully crafted, independent learning product: dark, clear, practical and approachable. The mobile experience must be compact without feeling cramped, expressive without being noisy, and consistent without becoming generic.

**The most important instruction:** protect the existing product decisions. Improve the experience through a coherent system—not through repeated isolated CSS patches or unnecessary redesigns.
