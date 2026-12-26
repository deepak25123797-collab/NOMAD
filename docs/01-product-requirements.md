# 1. Product requirements

[All documentation](README.md) · Next: [2. Technical requirements](02-technical-requirements.md)

What the NOMAD Nepal shop does, feature by feature, and what it deliberately does not do. Each feature says what
"done" means, so a change can be checked against it. Status is as of 26 December 2026.

## What the shop is for

NOMAD Nepal sells unisex clothes and bags online across Nepal. Shoppers order from their phones and pay in cash
when the parcel arrives, or with eSewa or Khalti. One owner runs everything (products, stock, orders, customers)
from one place: Sanity Studio at `/studio`.

## Who uses it

| Person | What they need |
| --- | --- |
| **Shopper** | Find an item in their size, order it in a minute on a phone, know what it costs before ordering, and follow the order. Many use mobile data and older phones. |
| **Owner** | Add and change products and stock, see new orders at once, confirm, deliver or cancel them, check wallet payments, and help customers who cannot sign in. |

## Goals

- An order takes under a minute on a phone once the shopper has an account.
- The price shown at checkout is the price paid: items, 13% VAT and delivery, nothing else.
- Stock never goes below zero, and one tap never makes two orders.
- The owner never needs a second admin tool besides Studio.

## Not in scope (on purpose)

- Card payments, or any payment taken by the site itself. Wallets are paid in their own apps, and the owner checks them.
- Browsing without an account. Everyone signs in first: see [Open questions](#open-questions).
- Marketing emails or messages, newsletters, discount codes, subscriptions or auto-renewals.
- Reviews, ratings, countdown timers or invented scarcity. "Only N left" appears only when real stock is 3 or fewer.
- Accessories in the size finder (bags have no size).

## Features

Status: **Built** = in the code and tested · **New** = built and tested on 26 December 2026 · **Planned** = agreed, not built.

Built is not the same as live. The live shop runs what is on GitHub's `main` branch; the size finder, the nightly backups
and everything marked New are on the `size-finder-and-motion` branch and go live when it is merged and pushed
([6. Implementation plan](06-implementation-plan.md)).

### Accounts

| Feature | Status | Done means |
| --- | --- | --- |
| Create an account | Built | Name, username, email, Nepali mobile number and password. The password needs 8+ characters, a capital letter, a small letter and a number, and cannot be a common word or the person's own name. |
| Agree to terms at sign-up | New | Two boxes, neither ticked for them: agree to the [terms](/terms) and read the [privacy policy](/privacy); 18 or older, or a parent or guardian agrees. The date and terms version are saved. |
| Sign in | Built | With username (any capitals) or email. 10 wrong tries per 15 minutes per connection and per account. |
| Forgot password | Built | The shopper asks; the owner sees the request in Studio and sends a new password on WhatsApp. Requests expire after 7 days. |
| Change details or password | Built | Needs the current password. A new password signs out every other device. |
| Download my data | New | One JSON file with the account, addresses, bag, saved items and orders. Never the password. |
| Delete my account | New | Needs the password and a press-and-hold. Refused while an order is on the way. Orders stay as sales records, unlinked. The owner's account cannot be deleted this way. |
| Sign out | Built | Asks first. Clears the bag, saved items and size-finder measurements from the device; they stay in the account. |

### Browsing

| Feature | Status | Done means |
| --- | --- | --- |
| Front page | Built | Photo, headline and button from Studio, new items, sections, story. |
| Shop and sections | Built | Sections from Studio, "New in", filters (size in stock, colour, price band, in stock only), sort, 24 items a page with "Show more". |
| Search | Built | As you type, from the search drawer. Matches name, section, description, colours and search words set in Studio, with common synonyms; every word typed must match. |
| Product page | Built | Photos per colour, sizes with stock, price with "plus 13% VAT", related items, "Ask on WhatsApp". |
| Size finder and try-on | Built | Height, weight and optional measurements give "Our pick for you" and a drawn figure wearing the item. The measurements stay on the device. Not shown for bags and accessories. |
| Saved items | Built | Heart on any item. Kept with the account. |

### Buying

| Feature | Status | Done means |
| --- | --- | --- |
| Bag | Built | Add with size and colour, change amounts, kept with the account on every device. |
| Checkout | Built | Address (province, district, municipality, ward, street, landmark), remembered for next time. Shows items, VAT, delivery and total before ordering. |
| Delivery price | Built | Rs. 150 in Kathmandu, Lalitpur and Bhaktapur; Rs. 250 elsewhere; free when items reach Rs. 5,000. |
| Pay | Built | Cash on delivery always. eSewa and Khalti only when the owner has filled in their numbers. |
| Wallet payment | Built | The order page shows the owner's own QR picture and number. The owner marks it paid in Studio. |
| Stock | Built | Taken when the order is placed and put back when it is cancelled. Two people cannot buy the last one. |
| Limits | Built | At most 5 waiting orders per account; 20 orders an hour per connection. |

### After ordering

| Feature | Status | Done means |
| --- | --- | --- |
| Order page | Built | Status, items, address, payment, and how to pay for wallets. |
| Track or cancel | Built | With the order number plus the phone number, signed in or not. Cancel until the owner confirms. |
| Order history | Built | The last 100 orders on the account page. |

### Owner (in Studio)

| Feature | Status | Done means |
| --- | --- | --- |
| Products and stock | Built | Name, price, sections, sizes, colours with photos, stock per colour and size, "Show in the shop", "New in". |
| Website content | Built | Announcement, front page, story, contact, social links, returns policy, wallet numbers and QR pictures. |
| Business details | New | Registered name, address and PAN/VAT number, shown on the contact, privacy, terms and returns pages and the footer. |
| Orders | Built | Tabs (new, confirmed, delivered, cancelled), search, 30 a page, confirm, deliver, cancel, mark paid, delete. |
| Customers | Built | List and search; forgotten-password requests first; make a new password and send it on WhatsApp. |
| Health | Built | Speed (P95) and a warning if the Sanity token stops working. |

### Information pages

| Feature | Status | Done means |
| --- | --- | --- |
| Story, Delivery and payment, Contact | Built | Text from Studio; delivery prices from the code, so they always match checkout. |
| Privacy policy, Terms, Returns and refunds | New | Open to everyone, signed in or not. Every statement matches what the code does. |
| Open-source licences | New | `/third-party-licenses.md`, made by each build. |

## Quality requirements

| Area | Requirement |
| --- | --- |
| Phones | Every page works at 375 px wide with no sideways scrolling. Touch targets are at least 42 px. |
| Accessibility | No failures in the axe checker on any page; everything works with a keyboard; focus is always visible; the size finder and photos have text alternatives. |
| Speed | Product browsing comes from Sanity's CDN, not our server. API P95 is shown in Studio. |
| Security | See the [security audit](review-security-audit.md). |
| Privacy | No trackers, analytics or advertising cookies. Fonts are served by the shop itself. See the [privacy policy](/privacy). |
| Reliability | A failed update keeps the previous version running; nightly encrypted backups, restore-tested. See [Deploy and backup](deploy-and-backup.md). |

## Open questions

These need the owner's decision. Each changes what the shop does:

1. **Let people browse without an account?** Today the whole shop is behind sign-in. Browsing first and signing in at
   checkout would collect less data and likely sell more.
2. **Returns policy.** How many days, what condition, who pays return delivery, how quickly refunds are paid. Fill in
   "Returns and exchanges" in Studio.
3. **VAT.** Prices are shown without VAT and 13% is added. Confirm the business is VAT-registered, and with an
   accountant whether listed prices must include VAT.
4. **How long orders are kept** after an account is deleted. The policy says "as long as Nepal's tax law requires";
   an accountant should give the number of years.
5. **A Shipped step.** The status exists but the owner has no button for it ([Gaps found](review-gaps-found.md)).
