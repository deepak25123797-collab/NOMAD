# 1. Product requirements

[All documentation](README.md) · Next: [2. Technical requirements](02-technical-requirements.md) · Drawing: [01-product-requirements.drawio](01-product-requirements.drawio)

What the NOMAD Nepal shop does, in plain words and in detail, and what it deliberately does not do. The first half
walks through the shop as a shopper and as the owner. The second half is a checklist: each feature says what "done"
means, so a change can be checked against it. Everything here was checked against the code on 27 December 2026.

## What the shop is for

NOMAD Nepal sells unisex clothes and bags online, with delivery anywhere in Nepal. Most shoppers use a phone,
often on mobile data. They make an account, pick their items, and pay in cash when the parcel arrives, or with
eSewa or Khalti. There are no cards and no online card payments.

One owner runs everything (products, photos, stock, orders, customers and the website's text) from one place:
Sanity Studio, at the shop's `/studio` address. The shop is live at **https://nomad-nepal-store.onrender.com**.

## Who uses it

| Person | What they need |
| --- | --- |
| **Shopper** | Find an item in their size, order it in about a minute on a phone, know the full price before ordering, and follow the order until it arrives. Many use mobile data and older phones. |
| **Owner** | Add and change products and stock, see new orders straight away, confirm, deliver or cancel them, check wallet payments, and help customers who cannot sign in. |

## What the shop does for a shopper, step by step

### 1. Make an account, or sign in

Every page of the shop is behind sign-in. Only the sign-in page and the privacy, terms and returns pages are open to
everyone. (Whether to let people browse first is an [open question](#open-questions).)

- **Creating an account** asks for a full name, a username (letters, numbers, `-` and `_`), an email address, a Nepali
  mobile number (starting 97 or 98, with or without +977) and a password.
- **The password** must have at least 8 characters, a capital letter, a small letter and a number. It cannot be a
  common password or contain the person's own name, username or email. The form ticks off each rule as it is met.
- **Two boxes** must be ticked, and neither is ticked for the shopper: "I agree to the terms and have read the privacy
  policy", and "I am 18 or older, or my parent or guardian agrees". The shop saves the date and which version of the
  terms they agreed to.
- **Signing in** works with the username (capitals do not matter) or the email. After 10 wrong passwords in 15
  minutes from one connection, the shop asks the person to wait 15 minutes. Each account also has a limit of 50 wrong
  passwords in 15 minutes, so a password-guesser cannot get round it by changing networks, and a stranger cannot
  lock the real owner out with a few tries.
- **Usernames are unique whatever the capitals:** "Maya" and "maya" cannot be two accounts.
- **Forgot your password?** The shopper sends a request from the sign-in page. The owner sees it at the top of the
  Customers list in Studio, makes a new password and sends it to the shopper on WhatsApp. A request lasts 7 days.
  The new password signs the shopper out everywhere, and at their next sign-in the shop asks them to choose their own
  before they carry on shopping.
  When the owner has added a WhatsApp number, the sign-in page also has a "Message us on WhatsApp" link for anyone stuck.

### 2. Look around the shop

- **The front page** shows the owner's photo, headline and button, the newest items, the sections as a sliding row,
  and the shop's story.
- **Sections** (such as T-Shirts, Hoodies, Jeans, Bags) are set by the owner. "New in" shows the items the owner has
  marked as new; they carry a small नयाँ label.
- **Filters:** size (only sizes in stock), colour, price (under Rs. 2,500; Rs. 2,500 to 5,000; Rs. 5,000 and over)
  and "In stock only". **Sorting:** Recommended (sold-out items last), price low to high, or price high to low. The
  filters stay in the page address, so going back from an item keeps them.
- **Long lists** show 24 items at a time, with a "Show more" button.
- **Search:** typing shows matches straight away. On a computer the search icon opens into a box in the header; on a
  phone it opens a search panel. It looks in the item's name, section, description, colours and the search words the
  owner added. It also understands common other words: "pants" finds jeans and trousers, "tee" finds T-shirts, "bag"
  finds totes and backpacks. Every word typed must match.

### 3. Look at an item

- Photos for each colour; picking a colour changes the photos.
- Sizes as buttons. A size that has run out in that colour is crossed out and cannot be picked.
- The price, with "plus 13% VAT" next to it, so nobody is surprised at checkout.
- "Only 2 left" appears only when 3 or fewer are really left. The shop never invents scarcity.
- **Order now** puts the item in the bag and goes straight to checkout. **Add to bag** keeps shopping. Either one
  first asks "Choose a size first." if no size is picked. On a phone, a bar with the name, price and button stays at
  the bottom of the screen.
- **Save for later** (a heart), **Ask on WhatsApp** (opens WhatsApp with the item's name and link already written,
  when the owner has added a WhatsApp number), details about the item, delivery and cancelling, and related items.

### 4. Find the right size (clothes only)

Clothing pages have a **Find your size** button. Bags and accessories do not, because they have no size.

1. The shopper enters height and weight, picks a body shape (Even, Athletic, Fuller middle or Fuller hips) and how
   they like clothes to fit (Slim, Regular, Relaxed or Oversized).
2. If they know their chest, waist, hips or shoulders, they can type them in centimetres or inches. The shop notices
   numbers that look like the wrong unit and offers to fix them.
3. The shop compares this with the item's size chart and shows **Our pick for you**, with a plain reason for each part
   of the body: Too tight, Snug, Good fit, Relaxed or Oversized. If no size fits, it says so instead of guessing.
4. A drawn figure of the shopper's shape wears the item in the chosen colour, so they can see the fit. If the owner
   has added a flat photo of the garment, the figure wears that photo.
5. One tap picks the suggested size. The measurements are remembered on that phone or computer only, for other
   items, and are erased when the shopper signs out. They are never sent to the shop's server.

### 5. Save items and fill the bag

- **Saved items** (the heart) and **the bag** belong to the account, so a phone and a laptop show the same ones. Up
  to 200 saved items and 30 lines in the bag.
- In the bag, the shopper can change how many of each (never more than are in stock) or remove a line. On a phone, a
  line can also be swiped left to remove it.
- The bag shows how much more to add for free delivery.

### 6. Check out

- **Address:** full name, mobile number, province, district, municipality, ward, street and an optional landmark. For
  the three valley districts the municipality fills in by itself. The address is remembered for the next order.
- **The total is shown before ordering**, made of items, delivery and 13% VAT. Nothing is added later.
- **Delivery:** Rs. 150 in the Kathmandu valley (Kathmandu, Lalitpur and Bhaktapur districts), Rs. 250 everywhere
  else, and **free when the items come to Rs. 5,000 or more**. VAT is worked out on the items only.

| Example | Items | Delivery | VAT 13% | Total |
| --- | --- | --- | --- | --- |
| One T-shirt to Kathmandu | Rs. 2,400 | Rs. 150 | Rs. 312 | **Rs. 2,862** |
| The same T-shirt to Pokhara | Rs. 2,400 | Rs. 250 | Rs. 312 | **Rs. 2,962** |
| Items worth Rs. 5,200, anywhere | Rs. 5,200 | free | Rs. 676 | **Rs. 5,876** |

- **Ways to pay:** cash on delivery is always offered. eSewa and Khalti are offered only when the owner has filled in
  their wallet numbers in Studio.
- **Pressing Place order:** the button turns into a progress bar while the order is sent. The server works out every
  price again itself (a shopper cannot change a price in the browser), takes the items out of stock and saves the
  order. Pressing twice, or a slow network, never makes two orders. If an item sold out in the meantime, the shop
  says which one.
- **Limits:** at most 5 orders waiting for the owner per account, and 20 orders an hour from one connection.
- **If the stock system is not answering,** the shop pauses ordering for a moment and suggests ordering on WhatsApp,
  rather than taking an order it cannot check.

### 7. Pay with eSewa or Khalti

The order page shows the owner's own QR code picture, the wallet number with a Copy button, the name on the wallet
account and the exact amount. On the same phone, the shopper can save the QR picture and open it from the wallet
app. The shopper pays in their eSewa or Khalti app; the owner then checks the payment in their own wallet app and
marks the order paid. (Only the owner's real QR picture is shown: codes made by a computer were refused by the
wallet apps.)

### 8. After ordering

- **The order page** shows the order number (such as `NMD-20261227-…`), the progress (Order received, Confirmed by the
  shop, Delivered), the items, the address, the payment and how to pay for wallets.
- **Cancelling:** the shopper can cancel while the order is still waiting for the owner. The items go back into
  stock. Once the owner has confirmed it, the shopper is asked to contact the shop instead.
- **Tracking:** the Track page finds an order from its number and the mobile number it was ordered with (the last 10
  digits are compared). This helps when someone ordered for a family member.
- **Order history:** the account page lists the shopper's last 100 orders.

### 9. The account page

- Change name, username, email or phone. This needs the current password. A new password signs the account out on
  every other device.
- **Download my data:** one file with the account, addresses, bag, saved items and orders. The password is never in it.
- **Delete my account:** needs the password and a press-and-hold on the button, so nobody deletes by accident. It is
  refused while an order is on its way. Orders stay as sales records for tax, no longer linked to anyone. The owner's
  account cannot be deleted this way.
- **Sign out** asks first. It clears the bag, saved items and size-finder measurements from that device. The bag and
  saved items are still in the account at the next sign-in; the measurements are gone. The server forgets that
  sign-in too, so a copy of it kept anywhere else stops working.

## What the shop does for the owner, in Studio

Studio asks for two sign-ins: the owner's Sanity account, then the shop's own owner account (about once a week). It
has three tabs, in this order: **Today**, **Items and website**, and **Orders and customers**.

- **Today** (the first page): the date and a greeting, buttons to add an item and open the shop, and a **Needs you**
  list with a count on a small red number plate for each thing waiting:
  - new orders to confirm, and customers who asked for a new password (from the shop's server);
  - "Orders cannot change stock right now" if Sanity refused the shop's key;
  - sold-out items, and items running low (3 or fewer left);
  - missing website details: eSewa or Khalti QR picture, phone, WhatsApp number, returns text, business name;
  - quieter, in ink: items with unpublished changes, and items hidden from the shop.

  Each line has the button that deals with it. When nothing is waiting it says "Nothing needs you right now". Below
  it, a **Stock** table lists every item with its photo, section and pieces left; pressing one opens it. The page
  refreshes when an item changes and every minute.
- **Products and stock:** name, price, section, description, sizes, colours with their own photos, stock for every
  colour and size, "Show in the shop" and "New in". Changes appear in the shop without any code update.
- **Website content:** the line at the very top, the front page photo, headline and button, the story, contact
  details, WhatsApp number, social links, eSewa and Khalti numbers with the name on the account and the QR pictures,
  and the returns policy.
- **Business details:** registered name, address and PAN/VAT number, shown on the contact, privacy, terms and returns
  pages and in the footer.
- **Orders:** tabs for New, To deliver, Delivered and Cancelled, with a count of new orders on the menu. Search by
  order number, customer name, phone, email or item name (capitals do not matter); 30 orders a page. On each order:
  - **Confirm order** moves it to To deliver; **Mark delivered** finishes it.
  - **Mark as paid** for eSewa and Khalti orders, after finding the payment in the wallet app. If a paid order is
    cancelled, Studio reminds the owner to return the money.
  - **Cancel order** needs a press-and-hold, so a slip of the finger cannot do it. It puts the items back into stock;
    if Sanity is not answering at that moment, the stock goes back on its own within a few minutes.
  - **Delete** is only offered on cancelled orders. Delivered orders stay as sales records.
- **Customers:** a list with search, 50 at a time with "Show more customers". Password requests come first, with a
  button to make a new password and send it on WhatsApp.
- **Health:** the shop's speed (on the Orders page once there are 20 requests to measure), and a warning if the
  connection to Sanity (where products and stock live) stops working, with what to do. Today shows the same warning.
- **Look:** Studio uses the shop's own colours and font (Anek Latin), its number-plate logo "NOMAD नेपाल" on the
  sign-in screen, and the plate mark as its icon.

A customer account that opens Studio's Orders tab sees "This account cannot open the admin page", with a button to
sign in with another account.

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

## Feature checklist

Status: **Built** = in the code and tested · **New** = built and tested on 26 or 27 December 2026 · **Planned** = agreed, not built.

Everything marked Built or New is live: GitHub's `main` branch holds it all, and Render runs `main` at
https://nomad-nepal-store.onrender.com since 27 December 2026 ([6. Implementation plan](06-implementation-plan.md)).

### Accounts

| Feature | Status | Done means |
| --- | --- | --- |
| Create an account | Built | Name, username, email, Nepali mobile number and password. The password needs 8+ characters, a capital letter, a small letter and a number, and cannot be a common password or the person's own name, username or email. |
| Agree to terms at sign-up | New | Two boxes, neither ticked for them: agree to the [terms](/terms) and read the [privacy policy](/privacy); 18 or older, or a parent or guardian agrees. The date and terms version are saved. |
| Sign in | Built | With username (any capitals) or email. 10 wrong tries per 15 minutes per connection, and 50 per account. Usernames are unique whatever the capitals. |
| Forgot password | Built | The shopper asks; the owner sees the request in Studio and sends a new password on WhatsApp. Requests expire after 7 days. The shopper is signed out everywhere and chooses their own password at the next sign-in. |
| Change details or password | Built | Needs the current password. A new password signs out every other device. |
| Download my data | New | One JSON file with the account, addresses, bag, saved items and orders. Never the password. |
| Delete my account | New | Needs the password and a press-and-hold. Refused while an order is on the way. Orders stay as sales records, unlinked. The owner's account cannot be deleted this way. |
| Sign out | Built | Asks first. Clears the bag, saved items and size-finder measurements from the device. The bag and saved items stay in the account; the measurements were only ever on the device. The server ends the session, so a copied cookie stops working. |

### Browsing

| Feature | Status | Done means |
| --- | --- | --- |
| Front page | Built | Photo, headline and button from Studio, new items, sections, story. |
| Shop and sections | Built | Sections from Studio, "New in", filters (size in stock, colour, price band, in stock only), sort, 24 items a page with "Show more". |
| Search | Built | Results as you type: a box in the header on a computer, a search panel on a phone. Matches name, section, description, colours and search words set in Studio, with common other words; every word typed must match. |
| Product page | Built | Photos per colour, sizes with stock, price with "plus 13% VAT", "Only N left" at 3 or fewer, related items, "Ask on WhatsApp". |
| Size finder and try-on | Built | Height, weight, body shape, fit and optional measurements give "Our pick for you" and a drawn figure wearing the item. The measurements stay on the device. Not shown for bags and accessories. |
| Saved items | Built | Heart on any item. Kept with the account, up to 200. |

### Buying

| Feature | Status | Done means |
| --- | --- | --- |
| Bag | Built | Add with size and colour, change amounts (never past the stock), kept with the account on every device, up to 30 lines. |
| Checkout | Built | Address (province, district, municipality, ward, street, landmark), remembered for next time. Shows items, VAT, delivery and total before ordering. |
| Delivery price | Built | Rs. 150 in Kathmandu, Lalitpur and Bhaktapur; Rs. 250 elsewhere; free when items reach Rs. 5,000. |
| Pay | Built | Cash on delivery always. eSewa and Khalti only when the owner has filled in their numbers. |
| Wallet payment | Built | The order page shows the owner's own QR picture, number and amount. The owner marks it paid in Studio. |
| Stock | Built | Taken when the order is placed and put back when it is cancelled. Two people cannot buy the last one. A crash or a Sanity outage half-way is put right by a check that runs every minute, and stock is never returned twice. |
| Limits | Built | At most 5 waiting orders per account; 20 orders an hour per connection. |

### After ordering

| Feature | Status | Done means |
| --- | --- | --- |
| Order page | Built | Status, items, address, payment, and how to pay for wallets. |
| Track or cancel | Built | With the order number plus the phone number, for any signed-in person. Cancel until the owner confirms. |
| Order history | Built | The last 100 orders on the account page. |

### Owner (in Studio)

| Feature | Status | Done means |
| --- | --- | --- |
| Products and stock | Built | Name, price, sections, sizes, colours with photos, stock per colour and size, "Show in the shop", "New in". |
| Website content | Built | Announcement, front page, story, contact, social links, returns policy, wallet numbers and QR pictures. |
| Business details | New | Registered name, address and PAN/VAT number, shown on the contact, privacy, terms and returns pages and the footer. |
| Orders | Built | Tabs (new, to deliver, delivered, cancelled), search that ignores capitals, 30 a page, confirm, deliver, cancel, mark paid, delete (cancelled orders only). |
| Customers | Built | List and search, 50 a page; forgotten-password requests first; make a new password and send it on WhatsApp. |
| Today page | New | First page of Studio: what needs the owner (orders, password requests, stock, missing website details, drafts, hidden items) and every item's stock. |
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
| Phones | Every page works at 320 and 375 px wide with no sideways scrolling, and no button text spills out. Touch targets are at least 42 px. |
| Accessibility | No failures in the axe checker on any page; everything works with a keyboard; focus is always visible; the size finder and photos have text alternatives; animations stop for people who turn them off. |
| Speed | Product browsing comes from Sanity's CDN, not our server. API P95 is shown in Studio. Animations stay smooth on a slow phone. |
| Security | No secret in any project file: keys are in the database or locked to the owner's Windows account. Passwords are hashed with Argon2id, roles are checked on the server, repeated requests are limited, and typed text is never run as a command (rechecked 30 December). See the [security audit](review-security-audit.md). |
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
