import { Mail, MapPin } from 'lucide-react';
import type { SanitySiteSettings } from '../sanity/settings';

type ContactPageProps = {
  settings: SanitySiteSettings | null;
};

function ContactPage({ settings }: ContactPageProps) {
  return (
    <section className="contact-page">
      <div className="contact-intro">
        <p>{settings?.contactEyebrow ?? 'GET IN TOUCH'}</p>
        <h1>{settings?.contactTitle ?? 'We’re here to help.'}</h1>
        <span>{settings?.contactBody ?? 'Questions about a piece, sizing, or an order? Send us a message and our team will be glad to help.'}</span>
      </div>
      <div className="contact-details">
        <article>
          <Mail aria-hidden="true" />
          <div>
            <h2>{settings?.contactEmailTitle ?? 'Email'}</h2>
            <p>{settings?.contactEmailBody ?? 'For order and product enquiries, please email us using the address on your order confirmation.'}</p>
          </div>
        </article>
        <article>
          <MapPin aria-hidden="true" />
          <div>
            <h2>{settings?.contactLocationTitle ?? 'Designed in Nepal'}</h2>
            <p>{settings?.contactLocationBody ?? 'We design everyday pieces for life on the move, from Kathmandu to wherever you’re headed.'}</p>
          </div>
        </article>
      </div>
    </section>
  );
}

export default ContactPage;
