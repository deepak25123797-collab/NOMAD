# NOMAD Nepal documentation

How the shop works, drawn from the code as it is now. GitHub shows the diagrams as pictures. In VS Code, open
the Markdown preview (a Mermaid extension may be needed).

Each flow shows who talks to whom when someone presses a button: the browser, the server (`server/`), the
database (Postgres on Neon) and Sanity (products, stock, photos, settings). Under each one, **"Where it can
break"** says what happens when something goes wrong. It should be the first thing to check in a meeting.

## For the head
- [website-overview-for-the-head.pdf](website-overview-for-the-head.pdf): the whole website in plain words, 4 pages

## Drawings (draw.io)
Every diagram here also comes as a draw.io file with the same name as its page, so it can be moved around, changed and
exported as a picture or PDF. [all-diagrams.drawio](all-diagrams.drawio) holds all 12 as pages in one file.

To open one: go to [app.diagrams.net](https://app.diagrams.net), choose **Open Existing Diagram** and pick the
file, or install the "Draw.io Integration" extension in VS Code and open the file there. The draw.io files
are a copy of the diagrams on these pages: after changing a flow, change both.

## Start here: the six documents
1. [Product requirements](01-product-requirements.md): what the shop does, feature by feature
2. [Technical requirements](02-technical-requirements.md): the tools and versions it is built on, and the rules for adding more
3. [App flow](03-app-flow.md): which page comes next when someone clicks
4. [Design brief](04-design-brief.md): colours, fonts, components and words, so every screen stays on brand
5. [Backend schema](05-backend-schema.md): where customer data lives, who can see it, how long it is kept
6. [Implementation plan](06-implementation-plan.md): what is done, what is waiting, what comes next

The shop's own policy pages, open to everyone: `/privacy`, `/terms`, `/returns`. Their text is in
`src/pages/LegalPages.tsx` and must stay true to the code.

## How we work
- [Design first, code last](process-design-first.md): diagrams, flows and design meetings before code

## Architecture
- [The big picture](architecture.md)

## Database
- [Tables and how they connect](database.md)
- [database.dbml](database.dbml): paste into [dbdiagram.io](https://dbdiagram.io/d) for a diagram you can arrange

## Flows
- [Create an account](flow-01-create-account.md)
- [Sign in, and every request after](flow-02-sign-in.md)
- [Add to bag and favourites](flow-03-bag-and-favourites.md)
- [Place an order](flow-04-place-an-order.md)
- [Pay by eSewa or Khalti](flow-05-wallet-payment.md)
- [Track or cancel an order](flow-06-track-or-cancel.md)
- [The owner handles an order](flow-07-owner-handles-an-order.md)
- [The owner changes a product](flow-08-owner-changes-a-product.md)
- [Size finder](flow-09-size-finder.md)

## Operations
- [Deploy and nightly backup](deploy-and-backup.md)

## Review
- [Gaps found while drawing the flows](review-gaps-found.md)
- [Security audit, 26 December 2026](review-security-audit.md)
