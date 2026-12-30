# 3. App flow

[All documentation](README.md) · Previous: [2. Technical requirements](02-technical-requirements.md) · Next: [4. Design brief](04-design-brief.md) · Drawing: [03-app-flow.drawio](03-app-flow.drawio)

Which page comes next when someone clicks. This is the map of screens; what happens on the server behind each
step is in the detailed flows ([create an account](flow-01-create-account.md), [place an order](flow-04-place-an-order.md) and the others).

## The map

```mermaid
flowchart TD
  start([Opens any shop address]) --> signedIn{Signed in?}
  signedIn -- no --> login[/login<br/>Sign in or Create an account/]
  signedIn -- yes --> page[The page they asked for]
  login -- "Sign in / Create account" --> back[Back to the page they asked for,<br/>or the front page]
  login -- "Forgot your password?" --> forgot[Forgot password form] --> login
  login -. "Privacy · Terms · Returns" .-> legal[/privacy · /terms · /returns<br/>open to everyone/]

  home[/ Front page/] -- "section tile, New in, View all" --> shop[/shop, /shop/:section, /new-arrivals/]
  shop -- "product photo or name" --> product[/product/:slug/]
  shop -- "+ on a card, then a size" --> bag[[Bag drawer]]
  product -- "Add to bag" --> bag
  product -- "Order now" --> checkout[/checkout/]
  product -- "Find your size" --> finder[[Size finder and try-on]] --> product
  bag -- "Order now" --> checkout
  checkout -- "Place order" --> order[/orders/:number<br/>thank you, how to pay/]
  order -- "Cancel order" --> order
  track[/track/] -- "order number + phone" --> order
  account[/account/] -- "an order" --> order
  account -- "Delete my account" --> login
```

## Every page

The header (menu, logo, sections, search, account, saved, bag, sign out) and the footer are on every page except
the sign-in page and the three policy pages, which have their own simple frames.

| Page | Address | Open to | Main clicks, and where they go |
| --- | --- | --- | --- |
| Sign in | `/login` | everyone | **Sign in** → the page they were sent from, or the front page (the owner goes to Studio). **Create an account** switches the form; **Create account** → same as sign in. **Forgot your password?** → request form → "We have your request". Policy links → that policy. |
| Privacy, Terms, Returns | `/privacy`, `/terms`, `/returns` | everyone | Between each other at the top; **Back to sign in** or **Back to the shop**. |
| Front page | `/` | signed in | Hero button and tiles → shop or a section; a product → product page. |
| Shop | `/shop`, `/shop/:section`, `/new-arrivals` | signed in | Section chips → that section. Filters and sort stay in the address, so Back works. **+** on a card → pick a size → bag drawer. **Show more** → 24 more. |
| Product | `/product/:slug` | signed in | Colour → photos change. Size → chosen (sold-out sizes cannot be picked). **Find your size** → size finder over the page. **Add to bag** → bag drawer. **Order now** → checkout. No size chosen → "Choose a size first". **Ask on WhatsApp** → WhatsApp with the item named. |
| Saved | `/saved` | signed in | A product → product page; heart → removes it. |
| Checkout | `/checkout` | signed in | **Place order** → order page, with a thank-you the first time. Empty bag → "Your bag is empty" and a link to the shop. Terms and returns links open in a new tab, so the form is kept. |
| Order | `/orders/:number` | signed in: their own orders, or any order with its number + phone | Wallet orders show the QR picture and number, and **Save QR picture**. **Cancel order** (until confirmed) → asks, then shows "This order is cancelled". |
| Track | `/track` | signed in | Order number + phone → order page. |
| Account | `/account` | signed in | An order → order page. **Save changes** (needs current password) stays here. **Download my data** → a file downloads. **Delete my account** → password → press and hold → signed out, sign-in page. **Sign out** → asks → sign-in page. |
| Story, Delivery, Contact | `/story`, `/delivery`, `/contact` | signed in | Links to the shop, track, policies; phone, WhatsApp and email open those apps. |
| Not found | anything else | signed in | **Go to the shop**. |

## Drawers and dialogs

They open over the current page and keep it underneath. Escape, the backdrop, or any link inside closes them,
and focus goes back to the button that opened them.

| Opened by | What it is |
| --- | --- |
| Menu button (phones) | New in, sections, view all, account, saved, track, delivery, story, contact, sign out |
| Search button | Type to search; results update as you type; Enter → shop page with the search |
| Bag button, **Add to bag** | Items, change amounts, total, "Add Rs. X more and delivery is free", **Order now** → checkout |
| Sign out, Cancel order, Delete account | A question first. Things that cannot be undone need a press and hold. |
| Find your size | Height, weight, optional measurements, fit preference, the figure, "Our pick for you" |

## The owner

```mermaid
flowchart LR
  studio[/studio/] -- "Sanity sign-in, then shop sign-in" --> today[Today<br/>what needs the owner, stock]
  today -- "Open orders, Open customers" --> orders[Orders and customers tab<br/>the shop's /admin pages inside Studio]
  today -- "Add stock, Add an item" --> products
  today -- "Edit website content" --> content
  today --> desk[Items and website]
  desk --> products[Products and stock]
  desk --> content[Website content and business details]
  orders -- "Confirm, Delivered, Cancel, Mark paid,<br/>Delete (cancelled only)" --> orders
  orders -- "Make new password" --> whatsapp[Send on WhatsApp]
```

Opening `/admin` in the shop sends the owner to Studio. A customer account that opens Studio's Orders tab sees
"Sign in with the shop owner's account instead".

## When something goes wrong

| Situation | What the person sees |
| --- | --- |
| Not signed in, or the session ran out | The sign-in page; after signing in they come back to the same page |
| Signed in with a password the owner sent | The account page, asking for a new password of their own before anything else |
| Products did not load | "The products did not load. Check your internet and try again." with **Try again** |
| The server does not answer | A clear message with what to do, never a blank page |
| Something sold out meanwhile | At checkout: which item, and that it can be removed |
| Ordering paused (Sanity not answering) | "Ordering is paused for a moment…" with WhatsApp as the way to order |
| A page crashed | **Reload the page** and **Go to the front page** |
