import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import type { Order } from '../data';
import { formatNpr } from '../lib/pricing';
import { useCatalog } from '../store';

const WALLETS = {
  ESEWA: { name: 'eSewa', number: 'esewaNumber', code: 'esewaCode', picture: '/payments/esewa-qr.jpg' },
  KHALTI: { name: 'Khalti', number: 'khaltiNumber', code: 'khaltiCode', picture: '/payments/khalti-qr.jpg' }
} as const;

/** The owner's own QR card, saved straight from the wallet app. Shown when no code was uploaded in Admin. */
function WalletPicture({ src, wallet }: { src: string; wallet: string }) {
  return (
    <div className="wallet-code wallet-picture">
      <img src={src} alt={`${wallet} QR code`} />
      <a href={src} download={`nomad-${wallet.toLowerCase()}-qr.jpg`}>Save QR picture</a>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="text-button" aria-label={`Copy ${label}`} onClick={() => {
      void navigator.clipboard.writeText(value).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => undefined);
    }}>{copied ? 'Copied' : 'Copy'}</button>
  );
}

/**
 * The owner's own code, drawn again from the text inside it, so it scans exactly like the one in their app.
 * The wallets do not publish their format and refuse codes made by others, so without one we only show the number.
 */
function WalletCode({ code, wallet }: { code: string; wallet: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const save = () => {
    const link = document.createElement('a');
    link.href = canvas.current?.toDataURL('image/png') ?? '';
    link.download = `nomad-${wallet.toLowerCase()}-qr.png`;
    link.click();
  };
  return (
    <div className="wallet-code">
      <QRCodeCanvas ref={canvas} value={code} size={640} level="M" marginSize={4} title={`${wallet} QR code`} role="img" aria-label={`${wallet} QR code`} />
      <strong>{wallet}</strong>
      <button type="button" onClick={save}>Save QR picture</button>
    </div>
  );
}

/** How to pay an unpaid eSewa or Khalti order. The shop checks the money arrived and marks it paid. */
function WalletPayment({ order }: { order: Order }) {
  const settings = useCatalog((state) => state.settings);
  if (order.paymentStatus !== 'UNPAID' || order.status === 'CANCELLED') return null;
  if (order.paymentMethod !== 'ESEWA' && order.paymentMethod !== 'KHALTI') return null;
  const wallet = WALLETS[order.paymentMethod];
  const number = settings[wallet.number];
  const code = settings[wallet.code];
  if (!number) return null;

  return (
    <section className={`wallet wallet-${wallet.name.toLowerCase()}`} aria-labelledby="pay">
      {code ? <WalletCode code={code} wallet={wallet.name} /> : <WalletPicture src={wallet.picture} wallet={wallet.name} />}
      <div>
        <h2 id="pay">Pay {formatNpr(order.total)} with {wallet.name}</h2>
        <p>Scan this QR code in the {wallet.name} app and enter the amount. Shopping on the same phone? Save the QR picture and open it from the app, or send the money to the number below.</p>
        <dl>
          <div><dt>{wallet.name} number</dt><dd>{number}</dd><CopyButton value={number} label={`${wallet.name} number`} /></div>
          {settings.walletName && <div><dt>Account name</dt><dd>{settings.walletName}</dd></div>}
          <div><dt>Amount</dt><dd>{formatNpr(order.total)}</dd><CopyButton value={String(order.total)} label="amount" /></div>
          <div><dt>Remarks</dt><dd>{order.orderNumber}</dd><CopyButton value={order.orderNumber} label="order number" /></div>
        </dl>
        <p className="muted">Write the order number in the remarks so we can match your payment. We check it ourselves, then this page shows it as paid.</p>
      </div>
    </section>
  );
}

export default WalletPayment;
