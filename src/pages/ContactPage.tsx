import { Link } from 'react-router-dom';
import { whatsappLink } from '../sanity/settings';
import { useCatalog } from '../store';

/** Only lists the ways to get in touch that the shop has filled in. */
function ContactPage() {
  const { contactTitle, contactBody, contactPhone, whatsappNumber, contactEmail } = useCatalog((state) => state.settings);
  const reachable = contactPhone || whatsappNumber || contactEmail;
  return (
    <div className="narrow">
      <title>Contact | NOMAD Nepal</title>
      <h1>{contactTitle ?? 'Contact'}</h1>
      <p>{contactBody ?? (reachable
        ? 'Questions about sizing, an item or your order? Get in touch.'
        : 'Look up your order, or read how delivery and payment work.')}</p>
      <dl className="facts facts-large">
        {contactPhone && <div><dt>Call</dt><dd><a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>{contactPhone}</a></dd></div>}
        {whatsappNumber && <div><dt>WhatsApp</dt><dd><a href={whatsappLink(whatsappNumber, 'Hello NOMAD, ')} target="_blank" rel="noreferrer">{whatsappNumber}</a></dd></div>}
        {contactEmail && <div><dt>Email</dt><dd><a href={`mailto:${contactEmail}`}>{contactEmail}</a></dd></div>}
        <div><dt>Your order</dt><dd><Link to="/track">Track or cancel it</Link></dd></div>
        <div><dt>Questions</dt><dd><Link to="/delivery">Delivery and payment</Link></dd></div>
      </dl>
    </div>
  );
}

export default ContactPage;
