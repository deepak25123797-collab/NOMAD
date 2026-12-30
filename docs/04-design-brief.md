# 4. Design brief

[All documentation](README.md) · Previous: [3. App flow](03-app-flow.md) · Next: [5. Backend schema](05-backend-schema.md) · Drawing: [04-design-brief.drawio](04-design-brief.drawio)

How NOMAD looks and sounds, so every screen stays on brand. The values here are the ones in `src/index.css`
and `src/App.css`; change them there, and here. Every token and component, with its class name and file, is listed in
the [design system](design-system.md).

## The idea

Nepali roads: the red-and-white number plate, black tarmac, grey dust. Plain, sturdy, useful, like the clothes.
Photos carry the mood; everything around them stays quiet so the clothes are what people look at.

## Colours

| Token | Hex | Use it for | Contrast |
| --- | --- | --- | --- |
| `--color-plate` | `#b8141f` | The logo plate, **ordering** buttons (Order now, Place order), errors, "pending" tags | white on it 6.6:1 |
| `--color-plate-dark` | `#960f19` | Hover on red buttons | white on it 8.8:1 |
| `--color-ink` | `#16181a` | Text, dark buttons, the announcement bar, the footer, focus rings | 17.8:1 on white |
| `--color-muted` | `#5b6066` | Secondary text, notes, labels in fact lists | 6.3:1 on white, 5.7:1 on tarmac |
| `--color-edge` | `#868b91` | Borders of inputs, size buttons, steppers, chips | 3.4:1 on white (WCAG asks 3:1 for controls) |
| `--color-line` | `#d5d8db` | Dividers only, never the edge of something pressable | decorative |
| `--color-tarmac` | `#f1f2f4` | Photo placeholders, hover backgrounds, skeletons | |
| `--color-delivered` | `#1f6b3a` | "Delivered" tags and success messages | 6.5:1 |

**Rules.** Red means "this buys something" or "this went wrong", nothing else: no red decoration. One red
button per screen at most. White on photos needs a dark gradient behind it. Every text colour pair must reach
4.5:1 (check with the [axe checker](#checking-a-screen)).

## Type

- **Fonts:** Anek Latin for English and Anek Devanagari for Nepali, both variable, served by the shop itself
  (never from Google). The fallback is the system font.
- **Base:** 17 px, line height 1.45. Inputs are 17 px so phones do not zoom in.
- **Headings:** weight 700, slightly narrow (`font-stretch: 90%`), tight line height 1.08, balanced wrapping.
  - h1: 32 to 48 px, depending on screen width
  - h2: 22 to 28 px
  - Front page headline: 46 to 124 px, weight 800, `font-stretch: 80%`
- **Nepali words** in English text get `lang="ne"` (as in "धन्यवाद, we have your order"), so screen readers say
  them properly.
- **Prices** are always `Rs. 1,234` (`formatNpr`), never a bare number.

## Shapes and space

- Two corner sizes: 4 px (`--radius`) for buttons, fields, tags and photos; 10 px (`--radius-panel`) for panels and
  dialogs. Chips, badges and pills fully round. No other corner sizes.
- Page edges: `--gutter`, 16 px on phones up to 40 px on wide screens.
- Buttons are at least 48 px tall, wide buttons 54 px. Icon buttons are at least 42 px square.
- Reading pages (`.narrow`) are at most 560 px wide; policy pages 720 px.
- The shop grid is 4 columns on wide screens, fewer on narrow ones.

## Components

| Component | Looks like | Use |
| --- | --- | --- |
| Plate | White text in a white-ruled box on red | The logo, and the order number on the order page |
| Button, red | Red fill, white text | Ordering only |
| Button, dark | Ink fill, white text | The main action on a page that is not ordering |
| Button, line | Ink outline | Second actions: Add to bag, Download my data |
| Button, danger | Red outline and text | Delete my account |
| Text button | Underlined text | Small actions inside text: Forgot your password? |
| Tag | Small rounded label | Order status: pending (red outline), confirmed (ink), delivered (green), cancelled (grey) |
| Field | Label above, 48 px input, note or error below | Every form |
| Checkbox | 19 to 20 px, ink | Never ticked for the person when it means agreeing to something |
| Drawer | Slides in from the left, right or top over a dimmed page | Menu, search, bag |
| Confirm dialog | Centred card with two buttons | Before signing out or cancelling. Things that cannot be undone need a press and hold. |
| Skeleton | Grey shimmer in the shape of what is coming | While anything loads: never a blank screen |

## Photos

- Real photos of the real item, upright, on a plain background, the same light across a section. Every photo in the shop
  is shown at 4:5, so keep the item clear of the edges.
- Each colour has its own photo, so the photo always matches what arrives.
- Every photo has a description for screen readers; purely decorative ones have none.
- Phones download small versions (`srcset`), and photos further down the page load when scrolled to.
- If a photo is ever made or changed by AI, say so next to it.

## Motion

- Short and quiet: most fades and slides take 120 to 260 ms, answers to a press up to about 400 ms, and only
  press-and-hold and the heart filling take 0.9 s. Pages fade in, drawers slide in, lists stretch a little at their ends.
- Nothing moves on its own to get attention: no pop-ups or countdowns. The one exception is the "Shop by section"
  row on the front page, which glides on every 5 seconds. It has a pause button, stops while hovered, focused or
  touched, and never moves by itself for people who turn animation off. Anything else that moves by itself needs the same.
- People who turn animation off in their phone settings get no animation at all (`prefers-reduced-motion`).

## The admin (Studio)

Studio wears the same brand (`studio/theme.ts`): its greys are the shop's blue-grey, its main buttons are ink rather
than Sanity's bright blue, its warnings are plate red, and its font is Anek Latin. The sign-in screen shows the plate
logo; the Today page puts each count on a small number plate, red when it needs the owner and ink when it can wait.
Red keeps the same meaning as in the shop: something needs doing or went wrong.

## Words

- Short sentences, everyday words, in the second person: "Your bag is empty", "Choose a size first".
- Say what happened and what to do next: "The products did not load. Check your internet and try again."
- Buttons say what they do: "Place order, Rs. 3,420", not "Submit".
- No pressure and no tricks: no fake scarcity, no pre-ticked boxes, no "No thanks, I don't like saving money".
  Costs are shown before the order button. Cancelling is as easy as ordering.
- Only say what is true: no "best quality", "eco-friendly" or "100% cotton" unless the owner can show it.

## Every screen

- Works at 375 px wide with no sideways scrolling, and with a keyboard alone.
- With the phone keyboard open, the page shrinks above it (`interactive-widget=resizes-content` in `index.html`),
  so the buy bar and the buttons under a form stay reachable.
- Every button answers a press: it shrinks a little while held, and anything that waits for the server says so in
  its label ("Placing your order…", "Saving…").
- The first Tab lands on "Skip to content". Focus is always visible: an ink ring, or white on dark areas.
- One `h1`, then headings in order.
- Loading shows a skeleton; an error shows a sentence and a way out; an empty list says why and links somewhere useful.
- The page title is `<What it is> | NOMAD Nepal`.

## Checking a screen

Run the axe accessibility checker at 1280 px and 375 px, and Tab through the whole page. A screen is ready
when axe finds nothing and every control can be reached and seen.
