# Gaps found while drawing the flows

[All documentation](README.md)

These came out of drawing the flows. Number 3 was fixed on 27 December 2026; the rest are still open:

1. **Nothing ever sets an order to SHIPPED.** The status exists in the database, the shop shows "On the way"
   for it, and orders can go from SHIPPED to delivered or cancelled. But the owner's screen has no "Shipped"
   button, so an order goes straight from confirmed to delivered.
2. **Wallet payments are checked by hand** ([Pay by eSewa or Khalti](flow-05-wallet-payment.md)). A merchant API from eSewa or Khalti would mark orders paid
   automatically and stop mistakes.
3. **Fixed 27 Dec: a server crash in the middle of an order** could leave stock taken with no order ([Place an order](flow-04-place-an-order.md)).
   Each order now has a stock record in Sanity, written in the same step as the stock, and a check every minute
   puts right any order or record a crash left half done.
4. **Sign-in bursts on the free plan** ([Sign in](flow-02-sign-in.md)) would slow down well before 100 per second, by estimate.
   This needs a load test on Render itself before a big sale.
5. **Rate limits live in one server's memory** ([Sign in](flow-02-sign-in.md)). That is fine for one server, but they need a shared
   store if the shop ever runs on two.
