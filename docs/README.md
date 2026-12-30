# NOMAD Nepal documentation

How the shop works, drawn from the code as it is now. The shop is live at https://nomad-nepal-store.onrender.com. GitHub shows the diagrams as pictures. In VS Code, open
the Markdown preview (a Mermaid extension may be needed).

Each flow shows who talks to whom when someone presses a button: the browser, the server (`server/`), the
database (Postgres on Neon) and Sanity (products, stock, photos, settings). Under each one, **"Where it can
break"** says what happens when something goes wrong. It should be the first thing to check in a meeting.

## For the head
- [website-overview-for-the-head.pdf](website-overview-for-the-head.pdf): all the documentation in one PDF, 79 pages, rebuilt on 30 December 2026: a one-page summary for the head, then the six documents, the system and design system, the nine flows, the agents guide, the three reviews (including the Cloudflare audit) and the threat model, each with its drawing

## Drawings (draw.io)
Every diagram here also comes as a draw.io file with the same name as its page, so it can be moved around, changed and
exported as a picture or PDF. Each of the six documents below has its own drawing too (`01-product-requirements.drawio`
to `06-implementation-plan.drawio`): the feature map, the tech stack, the page map, the colours and type, where
customer data lives, and the plan. [all-diagrams.drawio](all-diagrams.drawio) holds all 18 as pages in one file:
the six documents first, then the architecture, the database, flows 1 to 9 and deploy-and-backup.

To open one: go to [app.diagrams.net](https://app.diagrams.net), choose **Open Existing Diagram** and pick the
file, or install the "Draw.io Integration" extension in VS Code and open the file there. The draw.io files
say the same as the diagrams on these pages, in plainer words: after changing a flow, change both.

Every drawing uses the same colours: green for a person, blue for a shop screen, purple for the shop server,
yellow for where data is kept, grey for an outside service, red for what can go wrong, and dark green for the
end of a flow. In the flows, each column is who does the step and the numbers give the order.

## Start here: the six documents
1. [Product requirements](01-product-requirements.md): what the shop does, feature by feature
2. [Technical requirements](02-technical-requirements.md): the tools and versions it is built on, and the rules for adding more
3. [App flow](03-app-flow.md): which page comes next when someone clicks
4. [Design brief](04-design-brief.md): colours, fonts, components and words, so every screen stays on brand.
   Every token and component with its file: [Design system](design-system.md)
5. [Backend schema](05-backend-schema.md): where customer data lives, who can see it, how long it is kept
6. [Implementation plan](06-implementation-plan.md): what is done, what is waiting, what comes next

The shop's own policy pages, open to everyone: `/privacy`, `/terms`, `/returns`. Their text is in
`src/pages/LegalPages.tsx` and must stay true to the code.

## How we work
- [Design first, code last](process-design-first.md): diagrams, flows and design meetings before code
- [Guide for AI coding agents](ai-agents.md): the repo map, commands and the rules no change may break

## Architecture
- [The big picture](architecture.md): the parts, where each runs, keys and logins, how stock stays right
- [Design system](design-system.md): colours, type, space, components and motion, for the shop and Studio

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
- [Security audit, 26, 27 and 30 December 2026](review-security-audit.md)
- [Cloudflare security audit, 30 December 2026](review-cloudflare-audit.md): 51 read-only agents; no critical or high
  finding, 1 medium, 13 low, each with its fix
- [Threat model](threat-model.md) (draft of 30 December 2026, for the owner to check): who could attack the shop,
  what must never happen, and which code enforces each rule
