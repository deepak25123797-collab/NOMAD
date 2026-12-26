import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from '../components/Plate';
import { LEGAL_UPDATED } from '../lib/legal';
import { FREE_DELIVERY_FROM, formatNpr, OUTSIDE_DELIVERY, VALLEY_DELIVERY } from '../lib/pricing';
import { whatsappLink } from '../sanity/settings';
import { useAccount, useCatalog } from '../store';

/**
 * The privacy policy, terms of service and returns policy. Anyone can read them, signed in or not, because people
 * agree to them before they have an account. Every statement here describes what the code actually does: change
 * the page when the code changes.
 */
function LegalFrame({ title, children }: { title: string; children: ReactNode }) {
  const user = useAccount((state) => state.user);
  return (
    <div className="legal">
      <header className="legal-top">
        <Link to={user ? '/' : '/login'} className="header-logo"><Logo /><span className="sr-only">, {user ? 'home' : 'sign in'}</span></Link>
        <nav aria-label="Shop policies">
          <NavLink to="/privacy">Privacy</NavLink>
          <NavLink to="/terms">Terms</NavLink>
          <NavLink to="/returns">Returns and refunds</NavLink>
        </nav>
      </header>
      <main id="main" className="narrow legal-body">
        <title>{`${title} | NOMAD Nepal`}</title>
        <h1>{title}</h1>
        <p className="muted">Last changed {LEGAL_UPDATED}.</p>
        {children}
        <p><Link to={user ? '/' : '/login'}>{user ? 'Back to the shop' : 'Back to sign in'}</Link></p>
      </main>
    </div>
  );
}

/** Who runs the shop and how to reach them, from Website content in Studio. Only filled-in lines are shown. */
export function BusinessDetails() {
  const { businessName, businessAddress, panNumber, contactPhone, whatsappNumber, contactEmail } = useCatalog((state) => state.settings);
  return (
    <dl className="facts">
      <div><dt>Business</dt><dd>{businessName || 'NOMAD Nepal'}</dd></div>
      {businessAddress && <div><dt>Address</dt><dd className="prose">{businessAddress}</dd></div>}
      {panNumber && <div><dt>PAN / VAT number</dt><dd>{panNumber}</dd></div>}
      {contactPhone && <div><dt>Phone</dt><dd><a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>{contactPhone}</a></dd></div>}
      {whatsappNumber && <div><dt>WhatsApp</dt><dd><a href={whatsappLink(whatsappNumber, 'Hello NOMAD, ')} target="_blank" rel="noreferrer">{whatsappNumber}</a></dd></div>}
      {contactEmail && <div><dt>Email</dt><dd><a href={`mailto:${contactEmail}`}>{contactEmail}</a></dd></div>}
    </dl>
  );
}

export function PrivacyPage() {
  return (
    <LegalFrame title="Privacy policy">
      <p>This page says what NOMAD Nepal keeps about you, why, who else handles it, how long it is kept, and how to get a copy or have it deleted.</p>

      <h2>Who we are</h2>
      <BusinessDetails />

      <h2>What we keep, and why</h2>
      <ul className="legal-list">
        <li><strong>Your account:</strong> name, username, email, mobile number and password. You sign in with them, and we use the number to reach you about an order or a forgotten password. Your password is stored only in a scrambled form (Argon2id) that nobody can turn back into the password, not even us.</li>
        <li><strong>Your orders:</strong> the name, mobile number and delivery address you give, what you bought, the price, and how you chose to pay. We need them to deliver the order, to contact you about it, and as sales records.</li>
        <li><strong>Your last delivery address,</strong> so checkout is quicker next time.</li>
        <li><strong>Your bag and saved items,</strong> so they are there again when you sign in on any device.</li>
        <li><strong>The date you agreed to these terms,</strong> and which version you saw.</li>
        <li><strong>A forgotten-password request:</strong> the time you asked, so we know to send you a new password.</li>
        <li><strong>Server records:</strong> each request to our server is logged with its time, the page or action, whether it worked and how long it took. Your IP address is not written to these logs. To stop password guessing, our server remembers recent IP addresses in memory for up to an hour and never saves them. Render, which runs our server, keeps its own short-lived records of connections.</li>
      </ul>
      <p>We do not see or keep card details or your eSewa or Khalti password. You pay in their own apps, and we only see that the money arrived.</p>

      <h2>Kept only on your device</h2>
      <p>Your browser keeps a copy of your bag and saved items, and, if you use the size finder, the height, weight and measurements you enter. The measurements are never sent to us. Signing out deletes both from the device.</p>

      <h2>Cookies</h2>
      <p>We use one cookie, <code>nomad_session</code>, which keeps you signed in for up to 7 days. The shop does not work without it, so it does not need your permission. We use no advertising, analytics or tracking cookies, and no tracking tools of any kind, so there is nothing to accept or refuse.</p>

      <h2>Who else handles your data</h2>
      <p>These companies run parts of the shop for us. They may only use your data to provide their service to us.</p>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Companies that handle your data">
        <table className="legal-table">
          <thead><tr><th scope="col">Company</th><th scope="col">What they do</th><th scope="col">What they handle</th><th scope="col">Where</th></tr></thead>
          <tbody>
            <tr><td>Render</td><td>Runs the website and our server</td><td>Everything you send to the shop, while it is handled</td><td>Singapore</td></tr>
            <tr><td>Neon</td><td>Our database</td><td>Your account, addresses, bag, saved items and orders</td><td>Australia (Sydney)</td></tr>
            <tr><td>Sanity</td><td>Product details, photos and stock</td><td>No customer details. Your browser loads product photos from Sanity, so it sees your IP address.</td><td>Sanity's servers</td></tr>
            <tr><td>GitHub</td><td>Stores our nightly database backup</td><td>An encrypted copy of the database. GitHub cannot read it.</td><td>United States</td></tr>
          </tbody>
        </table>
      </div>
      <p>A backup copy is also kept on the shop owner's own computer. If you message us on WhatsApp, or pay with eSewa or Khalti, those companies handle that under their own privacy policies. Whoever delivers your parcel gets your name, mobile number and address.</p>
      <p>We do not sell or rent your data, we do not share it for advertising, and we do not use it, or let anyone else use it, to train AI.</p>

      <h2>How long we keep it</h2>
      <ul className="legal-list">
        <li><strong>Your account, bag, saved items and saved addresses:</strong> until you delete your account.</li>
        <li><strong>Orders:</strong> as long as Nepal's tax law requires us to keep sales records. If you delete your account, your orders are kept but no longer linked to any account.</li>
        <li><strong>A forgotten-password request:</strong> until you have a new password, and never longer than 7 days.</li>
        <li><strong>Server records:</strong> kept by Render for a short time, then deleted automatically.</li>
        <li><strong>Backups:</strong> 14 days on the owner's computer and 30 days on GitHub. Something deleted from the shop is gone from every backup within 30 days.</li>
      </ul>

      <h2>Your rights</h2>
      <ul className="legal-list">
        <li><strong>See your data:</strong> on <Link to="/account">your account page</Link>, “Download my data” gives you a file with everything we keep about your account and orders.</li>
        <li><strong>Correct it:</strong> change your details on your account page at any time.</li>
        <li><strong>Delete it:</strong> “Delete my account” on your account page deletes your account straight away. If an order is still on its way, cancel it or wait until it arrives first.</li>
        <li><strong>Ask or complain:</strong> contact us using the details above. We answer as soon as we can, and within 30 days.</li>
      </ul>

      <h2>Marketing</h2>
      <p>We do not send newsletters, offers or other marketing messages. We contact you only about your own orders and account. If we ever start, we will ask first, separately from these terms, and every message will tell you how to stop them.</p>

      <h2>Children</h2>
      <p>You need to be 18 or older to make an account, or have your parent's or guardian's permission. A parent or guardian who thinks their child gave us details without permission can contact us, and we will delete them.</p>

      <h2>Keeping it safe</h2>
      <p>Everything travels over encrypted connections, passwords are scrambled, the backup stored on GitHub is encrypted, and only the shop owner can see orders and customer details.</p>

      <h2>Changes</h2>
      <p>If this policy changes, the date at the top changes too. If the change affects what we do with your data, we tell you on the site before it applies.</p>
    </LegalFrame>
  );
}

export function TermsPage() {
  return (
    <LegalFrame title="Terms of service">
      <p>These terms are the agreement between you and NOMAD Nepal when you make an account or buy from the shop. Please read them with the <Link to="/privacy">privacy policy</Link> and the <Link to="/returns">returns and refunds policy</Link>.</p>

      <h2>Who we are</h2>
      <BusinessDetails />

      <h2>Your account</h2>
      <ul className="legal-list">
        <li>You need to be 18 or older, or have your parent's or guardian's permission.</li>
        <li>Give your real name and a mobile number we can reach you on. We use it to deliver your order.</li>
        <li>Keep your password to yourself. You are responsible for orders placed with your account.</li>
        <li>You can delete your account at any time on your account page.</li>
      </ul>

      <h2>Prices and fees</h2>
      <ul className="legal-list">
        <li>Prices are in Nepali rupees.</li>
        <li>13% VAT is added to the price of the items.</li>
        <li>Delivery costs {formatNpr(VALLEY_DELIVERY)} in Kathmandu, Lalitpur and Bhaktapur and {formatNpr(OUTSIDE_DELIVERY)} elsewhere, and is free when the items add up to {formatNpr(FREE_DELIVERY_FROM)} or more.</li>
        <li>Checkout shows the items, VAT, delivery and the total before you place the order. There are no other fees.</li>
      </ul>

      <h2>Orders</h2>
      <ul className="legal-list">
        <li>Placing an order asks us to sell you the items. The sale is agreed when we confirm the order.</li>
        <li>We may decline or cancel an order, for example if an item has sold out or we cannot reach you. If you have already paid, we refund all of it.</li>
        <li>You can cancel on your order page until we confirm the order. After that, contact us.</li>
        <li>Colours can look a little different on different screens.</li>
        <li>The size finder and “Our pick for you” are estimates from the measurements you enter, not a promise of fit.</li>
      </ul>

      <h2>Paying</h2>
      <p>You can pay in cash when your order arrives, or with eSewa or Khalti when we show them at checkout. We check each wallet payment ourselves before marking the order as paid. We never ask for your wallet password or PIN.</p>

      <h2>Returns and refunds</h2>
      <p>See the <Link to="/returns">returns and refunds policy</Link>.</p>

      <h2>The website</h2>
      <ul className="legal-list">
        <li>We try to keep the shop working all the time but cannot promise it. It can be slow to open after a quiet spell, and it can be down now and then. If it is, you can order on WhatsApp.</li>
        <li>Do not try to break into the shop, overload it, get at other people's details, or copy its photos and text for your own use. They belong to NOMAD Nepal.</li>
        <li>We may suspend an account used to break these terms.</li>
      </ul>

      <h2>Our responsibility</h2>
      <p>We are responsible for selling you items as described. Nothing in these terms takes away the rights you have under Nepal's consumer protection law.</p>

      <h2>Law</h2>
      <p>These terms are governed by the law of Nepal.</p>

      <h2>Changes</h2>
      <p>If these terms change, the date at the top changes too. The terms that apply to an order are the ones shown when you placed it.</p>
    </LegalFrame>
  );
}

export function ReturnsPage() {
  const { returnsPolicy } = useCatalog((state) => state.settings);
  return (
    <LegalFrame title="Returns and refunds">
      <h2>Cancelling an order</h2>
      <p>You can cancel on <Link to="/track">your order page</Link> until we confirm the order. It costs nothing. After we confirm it, contact us and we will see what we can do.</p>

      <h2>Refunds</h2>
      <ul className="legal-list">
        <li>If you paid with eSewa or Khalti and the order is cancelled, by you or by us, we refund the full amount, including delivery and VAT, to the wallet you paid from.</li>
        <li>If you chose cash on delivery, nothing has been paid, so there is nothing to refund.</li>
      </ul>

      <h2>Returns and exchanges</h2>
      {returnsPolicy
        ? <p className="prose">{returnsPolicy}</p>
        : <p>Contact us before you send anything back, and we will tell you what to do. Your rights under Nepal's consumer protection law apply in every case, for example if an item arrives faulty or is not what you ordered.</p>}

      <h2>Get in touch</h2>
      <BusinessDetails />
    </LegalFrame>
  );
}
