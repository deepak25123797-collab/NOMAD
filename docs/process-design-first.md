# How to build a project: design first, code last

[All documentation](README.md)

This is the way of working we were advised to follow, written down so the whole team works the same way.
Each part links to where the NOMAD shop already follows it.

**The short version:** most of a project is design: diagrams, system design, and meetings about where things
break. Code comes last. Now that AI writes and polishes code quickly, the design is the part that decides
whether a project works.

---

## 1. Most of the work is diagrams, not code

Projects run the opposite way to how they feel when you build alone. Alone, the fun part is coding, so we
start there. In real projects most of the time goes into:

- drawing the diagrams (the database and the action flows);
- system design: which libraries and functions to use and not use, which server, how many requests per
  second it must handle, and so on;
- meetings that go through those diagrams.

Only once all of that is ready does the coding start. By then everyone knows exactly what to write.

---

## 2. The database diagram

Draw every table, what each one holds, and how the tables connect.

- **Tables and their fields.** For example, a `User` table holds the users and their details (properties).
- **Connections.** Each user has one cart, so `Cart` connects to `User`. A cart can hold many items, so
  `Item` is another table connected to `Cart`. This is the kind of UML diagram made at college.
- **Primary and foreign keys** show how the connections work. Sanity doesn't use them much, but the diagram
  still has to show which table connects to which.

**How to make it quickly:** ask AI to write the database as code (SQL, or DBML), paste the code into
[dbdiagram.io](https://dbdiagram.io/d), and then drag the tables around until the diagram is easy to read.

**In NOMAD:** [database.dbml](database.dbml) is ready to paste into dbdiagram.io, and
[database.md](database.md) shows the same diagram on GitHub.

> One difference from the example above: in NOMAD the bag is not a separate `Cart` table with `Item` rows. It
> is a list stored on the `User` row (`User.bag`), because a bag is always read and saved whole. Orders use
> the classic shape: `Order` has many `OrderItem` rows. A design meeting should agree on choices like this.

---

## 3. Action diagrams (flows)

An action diagram shows a flow through the server: what happens, step by step, from a button press to the
database and back, and where each part connects.

**Example, sign in:**

1. The user presses **Sign in**.
2. The front end takes the username and password, and sends them to the back end as a POST request.
3. A function on the back end is called.
4. It hashes the password and checks it against the database: it reads the stored hash and sees whether the
   two match.
5. If they match, the front end gets an "OK, signed in" answer with the customer's data, and the user is
   signed in.

**Example, add to cart:**

1. The user opens a product and presses **Add to cart**.
2. The product's id (and size) is sent to the back end, where a function is called.
3. The back end puts that product in that size into the user's cart.

**How many:** not every flow in the app, which would be too much. Pick the **5–10 important ones**: sign in,
add to cart, buying a product, payment, making an account, and so on.

Drawing them has two benefits. You get used to connecting the diagram to the code, and you can check the code
against the diagram later.

**In NOMAD:** nine flows, listed in the [index](README.md#flows), each drawn from the real code:
[sign in](flow-02-sign-in.md), [add to bag](flow-03-bag-and-favourites.md),
[place an order](flow-04-place-an-order.md), [payment](flow-05-wallet-payment.md) and more.

---

## 4. Design meetings: where does it break?

A design meeting goes through the diagrams together and asks where each one breaks:

- "This person has to be able to sign in. What if 100 people sign in in the same second? It must still work,
  and it must not break."
- One person says "it breaks here", and another thinks of a fix.
- Then the fix is checked too: if we add this, does something further along go wrong?

Every flow in NOMAD ends with a **"Where it can break"** section for exactly this. The weak spots found so far
are collected in [review-gaps-found.md](review-gaps-found.md). For example, the "100 sign-ins in one
second" question was measured in [the sign-in flow](flow-02-sign-in.md).

---

## 5. Building it: skeleton, flesh, then cleaning

Once the design is agreed:

1. **Look for open-source projects** that already do what each requirement needs. If one fits, use its code.
   If not, keep looking, and repeat for every requirement.
2. **Build the skeleton, then the flesh.** Joining that existing code together gives you not only the
   skeleton of the project but most of the flesh around it.
3. **Clean it out.** Other people's code carries things we don't need. For example, a function goes
   1 → 2 → 3 → 4 when we only need 1 → 4, so we remove 2 and 3 and join 1 to 4 directly.
4. **Polish.** Last come the small features that someone always has to write by hand, and the finishing
   touches.

---

## 6. Why design matters even more with AI

AI now does the last two steps (cleaning and polishing code) very quickly, often in one go. So the part that
still needs people, and makes the difference, is the design: the diagrams, the flows, and the meetings
about where things break. Design a project well, and the code follows quickly.

---

## Where NOMAD stands

The shop is almost finished. What is left is mostly polishing, plus wiring in new features such as the size
finder. That should take about a week. Everything from the advice above is in place:

| Advice | In NOMAD |
|---|---|
| Database diagram, pasteable into dbdiagram.io | [database.md](database.md), [database.dbml](database.dbml) |
| 5–10 action diagrams of the important flows | nine flows: `flow-01` to `flow-09` ([list](README.md#flows)) |
| Where each flow can break | "Where it can break" at the end of each flow |
| Load question: 100 sign-ins per second | Measured and explained in [the sign-in flow](flow-02-sign-in.md) |
| Problems found in review | [review-gaps-found.md](review-gaps-found.md) |
| How it is built and deployed | [architecture.md](architecture.md), [deploy-and-backup.md](deploy-and-backup.md) |
