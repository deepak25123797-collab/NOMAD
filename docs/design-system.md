# Design system

[All documentation](README.md) · Why it looks this way: [4. Design brief](04-design-brief.md)

The building blocks of the NOMAD Nepal shop and its Studio admin: every colour, size and component, with the file
and class name to use. The [design brief](04-design-brief.md) says why and when; this page says what and where.
Everything here was read from the code on 27 December 2026. When a value changes, change it in the code first
(`src/index.css`, `src/App.css`, `studio/theme.ts`), then here.

## Where the values live

| Place | What it holds |
| --- | --- |
| `src/index.css` | The colour tokens (Tailwind `@theme`), the font, base type, buttons, fields, tags, the plate, focus, dialogs, reduced motion |
| `src/App.css` | Page layouts and every other component (header, cards, drawers, checkout, size finder, wallet, skeletons) |
| `src/components/TryOn.css` | The size finder's figure |
| `src/pages/admin/admin.css` | The orders and customers pages inside Studio |
| `studio/theme.ts` | Studio's colours and font, built from the same tokens |
| `studio/components/Brand.tsx` | The plate logo, plate mark and plate count for Studio |

Tailwind is used only for its `@theme` tokens and reset. Components are plain CSS classes, not utility classes.

## Colour

Every grey is the ink's own cool blue-grey (hue 210) and every red is the plate's own red (hue 356), lighter or darker.
Nothing warm or orange.

### Main tokens

| Token | Value | Use | Contrast |
| --- | --- | --- | --- |
| `--color-plate` | `#b8141f` | Logo plate, ordering buttons, errors, "New" order tag, invalid fields | white on it 6.6:1 |
| `--color-plate-dark` | `#960f19` | Hover on red buttons | white on it 8.8:1 |
| `--color-ink` | `#16181a` | Text, dark buttons, announcement bar, footer, focus ring, checkboxes | 17.8:1 on white |
| `--color-muted` | `#5b6066` | Secondary text, notes, field hints | 6.3:1 on white |
| `--color-edge` | `#868b91` | Borders of inputs and anything pressable | 3.4:1 on white |
| `--color-line` | `#d5d8db` | Dividers only | decorative |
| `--color-tarmac` | `#f1f2f4` | Photo placeholders, hover backgrounds, skeletons | |
| `--color-delivered` | `#1f6b3a` | "Delivered" tag, success messages, finished steps | 6.5:1 on white |

### Supporting tokens

| Token | Value | Use |
| --- | --- | --- |
| `--color-ink-soft` | `#3d4247` | Softer dark text in the size finder |
| `--color-quiet` | `#8d9298` | Sold-out sizes and disabled steppers |
| `--color-chip` | `#e2e4e6` | The "Cancelled" tag, the size finder's stage |
| `--color-shine` | `#f6f7f8` | Skeletons and photos still loading |
| `--color-on-ink`, `--color-on-ink-muted`, `--color-on-ink-line` | `#d7dadd`, `#b4b9be`, `#3b3f43` | Links, small text and lines on the dark footer |
| `--color-plate-deep`, `--color-plate-wash` | `hsl(356 80% 27%)`, `hsl(356 75% 95%)` | Place order while sending; the admin warning; danger-button hover; "too tight" in the size finder |
| `--color-good-wash`, `--color-good-deep`, `--color-good-bright` | greens at hue 141 | "Good fit" in the size finder |
| `--fade-to-ink` | an eased 8-stop fade | The dark gradient behind white text on the front-page photo |
| `--shadow-dialog` | two soft shadows tinted blue-grey | Dialogs and the header search results only |

## Type

| Role | Value |
| --- | --- |
| Family | `--font-sans`: Anek Latin Variable, then Anek Devanagari Variable, Noto Sans Devanagari, the system font. Served by the shop from Fontsource, never from Google. |
| Base | 17 px, line height 1.45. Inputs 17 px, so phones do not zoom in. |
| h1 | `clamp(32px, 4.2vw, 48px)`, weight 700, `font-stretch: 90%`, line height 1.08, `text-wrap: balance` |
| h2 | `clamp(22px, 2.2vw, 28px)`, same weight and stretch |
| Front page headline | 46 to 124 px, weight 800, `font-stretch: 80%` |
| Small text | `.muted` 16 px; tags 14 px; field errors 15 px |
| Nepali words | `lang="ne"`, as in the logo `<i lang="ne">नेपाल</i>` |
| Prices | `formatNpr` gives `Rs. 1,234`, with tabular figures in tables |

## Space, size and shape

| Token or rule | Value |
| --- | --- |
| `--gutter` | `clamp(16px, 3vw, 40px)`: the page edge |
| `--radius`, `--radius-panel` | Two sizes only. `--radius` (4 px): buttons, fields, tags, photos with corners, the QR code. `--radius-panel` (10 px): panels and dialogs (bag summary, wallet box, confirm box, search results, size finder). Badges, chips and the search pill are fully round (`999px`), icon buttons and swatches are circles. The plate logo keeps its own 5 px |
| Buttons | at least 48 px tall; `.button-wide` 54 px and 18 px text |
| Icon buttons | at least 42 px square |
| Reading width | `.narrow` 560 px; policy pages (`.legal-body`) 720 px |
| Shop grid | `.grid`: 4 columns, 3 below 900 px, 2 below 700 px |
| Photos | 4:5 everywhere in the shop: cards, the front-page tiles, search results, the product page and the story page. Studio thumbnails square |
| Breakpoints | 1360, 900, 700 and 420 px (`max-width`) |
| Smallest screen | 320 px (`body { min-width: 320px }`) |

## Components in the shop

| Component | Class or file | Notes |
| --- | --- | --- |
| Logo | `Logo` in `src/components/Plate.tsx`, `.plate .plate-logo` | White text in a white-ruled box on plate red: "**NOMAD** नेपाल" |
| Plate | `Plate`, `.plate` | Also used for the order number on the order page |
| Status tag | `StatusTag`, `.tag-pending`, `-confirmed`, `-shipped`, `-delivered`, `-cancelled` | Says New, Confirmed, On the way, Delivered, Cancelled |
| Buttons | `.button` plus `-red` (ordering only), `-dark` (main action), `-line` (second action), `-white` (on dark), `-danger`, `-wide`; `.text-button` | One red button per screen at most |
| Progress button | `.button-progress` | Place order: fills with red while the order is sent |
| Press and hold | `ConfirmDialog.tsx`, `.hold-button`, `.hold-fill` | 900 ms hold for things that cannot be undone |
| Field | `.field` (label, input, `small` hint, `em` error), `.fields` | `aria-invalid="true"` turns the border red |
| Checkbox | `.check`, `.check-top` | 19 to 20 px, ink. Never ticked for the person when it means agreeing |
| Password | `PasswordInput.tsx`, `PasswordRules.tsx` | Show/hide button; each rule ticks off as it is met |
| Product card | `ProductCard.tsx`, `.card` and its parts | Photo, name, price, "+" size picker, heart, sold-out and new flags |
| Heart | `LiquidHeart.tsx`, `Burst.tsx` | Fills like liquid when saved |
| Drawer | `Drawer.tsx`, `.drawer-left`, `-right`, `-top` | Menu, search and bag. Escape or the backdrop closes it; focus goes back |
| Dialog | `.confirm` | Centred card, `--shadow-dialog`, dimmed backdrop |
| Skeleton | `Skeleton.tsx`, `.skeleton-*` | Grey shimmer in the shape of what is coming. Never a blank screen |
| Section slider | `SectionSlider.tsx` | The only thing that moves by itself: every 5 s, with a pause button |
| Bag lines | `BagLines.tsx`, `.bag-lines` | Swipe left to remove on a phone |
| Wallet box | `WalletPayment.tsx`, `.wallet` | The owner's own QR picture, number, Copy and the exact amount |
| Size finder | `FitModel.tsx`, `TryOn.tsx`, `TryOn.css` | Drawn figure wearing the item |
| Photo | `Photo.tsx` | `srcset` from the Sanity CDN, lazy below the fold, tarmac placeholder |
| Steps | `.steps` | Order received, Confirmed by the shop, Delivered |

## Motion

| Kind | Duration | Example |
| --- | --- | --- |
| Fades and pop-ins | 120 to 400 ms | Page fade 220 ms, `grow-in` 220 to 260 ms, items revealed on scroll 360 ms, empty states 400 ms |
| Drawers | 240 ms | Slide in from the left, right or top |
| Growing card | 360 ms | Tapping a product card grows its photo into the product page's first photo (View Transitions: `growFromCard` and `photoTransitionName` in `src/lib/motion.ts`). Browsers without it open the page normally |
| Drawn underline | 260 ms | Footer links, menu links and card titles: the line draws from the left on hover or focus |
| Wrong sign-in | 400 ms | The error message shakes once, on every wrong try (`tries` in `LoginPage.tsx`) |
| Press feedback | 120 ms | While held, buttons shrink to 98 %, icon buttons, size and colour buttons and steppers to 92 % |
| Responses to a press | 300 to 420 ms | Card leaving 320 ms, search box opening 380 ms, heart squash 420 ms |
| Hold and fill | 900 to 950 ms | Press-and-hold, the heart filling up, the burst around it |
| Lists at their ends | spring, 460 ms | `useElastic` in `src/lib/motion.ts`: pull past the end, spring back |

People who turn animation off get none: `prefers-reduced-motion` stops every animation and transition in CSS, and
`calm()` in `src/lib/motion.ts` stops it in code. The press-and-hold fill is the one thing kept, because it shows how
long to hold.

## Studio (admin)

Studio is built with Sanity UI and themed in `studio/theme.ts` with `buildTheme` from `@sanity/ui/theme`:

| Studio scale | Built from | Effect |
| --- | --- | --- |
| `gray` | hue 210, 7% saturation | The shop's blue-grey ink and tarmac |
| `blue` | hue 210, 30%, darker steps | Main buttons and selections read as ink, not a bright accent |
| `red` | hue 356, 78% | The plate red: warnings and critical tones |
| Font | Anek Latin Variable | The shop's own font, bundled with Studio |

Colours are written as hex, because Sanity UI reads HSL only in the old comma form.

| Studio piece | File | What it is |
| --- | --- | --- |
| `PlateMark` | `studio/components/Brand.tsx` | The N mark from the favicon: Studio's icon |
| `PlateLogo` | same | "NOMAD नेपाल" plate, on the sign-in screen at 22 px |
| `PlateCount` | same | A count on a small number plate: red when it needs the owner, ink when it is quiet |
| Today | `studio/components/Today.tsx` | First page: Needs you list and Stock table, in a `Container width={2}` |
| Sign-in | `studio/components/ShopSignIn.tsx` | "Shop admin" card, 400 px wide, centred, with the plate logo |

Inside Studio, use Sanity UI components (`Card`, `Stack`, `Flex`, `Button`, `Text`) and their props rather than new
CSS. A bordered list is `<Card radius={3} border overflow="hidden">` with rows divided by `borderTop`.

## Checking a screen

Run the axe checker at 1280 px and 375 px, then Tab through the whole page. A screen is ready when axe finds nothing,
every control can be reached and its focus seen, and nothing scrolls sideways at 320 px.
