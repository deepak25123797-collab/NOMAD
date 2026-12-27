import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BagLines from '../components/BagLines';
import { landmarkLine, streetLine } from '../data';
import type { Order } from '../data';
import { api, ApiError, errorMessage } from '../lib/api';
import { FREE_DELIVERY_FROM, formatNpr, priceOrder, VALLEY_DISTRICTS } from '../lib/pricing';
import { NEPAL_DISTRICTS } from '../nepal-locations';
import { useAccount, useBag, useCatalog, useShopper } from '../store';

const PAYMENTS = [
  { id: 'COD', name: 'Cash on delivery', note: 'Pay the rider when it arrives.' },
  { id: 'ESEWA', name: 'eSewa', note: 'Place the order, and the next page shows how to pay.' },
  { id: 'KHALTI', name: 'Khalti', note: 'Place the order, and the next page shows how to pay.' }
] as const;

const EMPTY = { name: '', phone: '', district: '', municipality: '', ward: '', street: '', landmark: '' };
type Details = typeof EMPTY;

function check(details: Details) {
  const errors: Partial<Details> = {};
  if (details.name.trim().length < 2) errors.name = 'Enter your full name.';
  if (!/^(\+977[- ]?)?9[78]\d{8}$/.test(details.phone.trim())) errors.phone = 'Enter a 10-digit mobile number starting with 97 or 98.';
  if (!details.district) errors.district = 'Choose your district.';
  if (details.municipality.trim().length < 2) errors.municipality = 'Enter your city or municipality.';
  if (!/^\d{0,2}$/.test(details.ward.trim())) errors.ward = 'Enter a number.';
  if (details.street.trim().length < 2) errors.street = 'Enter your street or tole.';
  return errors;
}

function CheckoutPage() {
  const navigate = useNavigate();
  const { user, setUser } = useAccount();
  const catalogStatus = useCatalog((state) => state.status);
  const { esewaNumber, khaltiNumber } = useCatalog((state) => state.settings);
  // A wallet is only offered once the shop has entered a number to pay to.
  const payments = PAYMENTS.filter(({ id }) => id === 'COD' || (id === 'ESEWA' ? esewaNumber : khaltiNumber));
  const { lines, subtotal } = useBag();
  const orderPlaced = useShopper((state) => state.orderPlaced);
  const [details, setDetails] = useState<Details>(EMPTY);
  // Someone who ordered before sees their address as it is, ready to order, instead of a form.
  const [addressView, setAddressView] = useState<'loading' | 'saved' | 'form'>('loading');
  const [payment, setPayment] = useState<(typeof PAYMENTS)[number]['id']>('COD');
  const [errors, setErrors] = useState<Partial<Details>>({});
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // Reused if the shopper retries after a dropped connection, so they never order twice.
  const orderKey = useRef(crypto.randomUUID());

  useEffect(() => {
    if (!user) return;
    let active = true;
    const start = (saved: Partial<Details> | null) => {
      if (!active) return;
      const known: Partial<Details> = { ...saved, name: user.name, phone: user.phone };
      const fill = (typed: Details) => Object.fromEntries(Object.keys(EMPTY).map((key) =>
        [key, typed[key as keyof Details] || known[key as keyof Details] || ''])) as Details;
      setDetails(fill);
      setAddressView((view) => view !== 'loading' ? view : Object.keys(check(fill(EMPTY))).length === 0 ? 'saved' : 'form');
    };
    // The saved address is only a shortcut: without it the form opens.
    api<{ address: Partial<Details> | null }>('GET', '/addresses').then(({ address }) => start(address), () => start(null));
    return () => { active = false; };
  }, [user]);

  const { delivery, vat, total } = priceOrder(subtotal, details.district);
  const blocked = lines.some((line) => line.problem);

  const placeOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const found = check(details);
    setErrors(found);
    const firstError = Object.keys(found)[0];
    if (firstError) {
      form.current?.querySelector<HTMLElement>(`[name="${firstError}"]`)?.focus();
      return;
    }
    if (blocked) {
      setProblem('Something in your bag is not available. Change or remove it first.');
      return;
    }
    setSending(true);
    setProblem('');
    try {
      const province = Object.entries(NEPAL_DISTRICTS).find(([, districts]) => districts.includes(details.district))?.[0] ?? '';
      const { order } = await api<{ order: Order }>('POST', '/orders', {
        idempotencyKey: orderKey.current, paymentMethod: payment, ...details, province,
        items: lines.map(({ item }) => item)
      });
      navigate(`/orders/${order.orderNumber}`, { replace: true, state: { order, justPlaced: true } });
      orderPlaced(order.orderNumber, details.phone);
      void useCatalog.getState().load();
    } catch (failure) {
      // Their sign-in ran out. This opens the sign-in page, which comes back here with the bag intact.
      if (failure instanceof ApiError && failure.status === 401) {
        setUser(null);
        return;
      }
      setProblem(errorMessage(failure));
      setSending(false);
      // Stock may have changed, so show the latest.
      void useCatalog.getState().load();
    }
  };

  const change = (name: keyof Details, value: string) => {
    const next = { ...details, [name]: value };
    // In the valley the city has the same name as the district, so nobody needs to type it.
    if (name === 'district' && (!details.municipality || VALLEY_DISTRICTS.includes(details.municipality))) next.municipality = VALLEY_DISTRICTS.includes(value) ? value : '';
    setDetails(next);
    // Clears the red message as soon as the field is right, without nagging mid-typing.
    const left = check(next);
    setErrors(Object.fromEntries(Object.entries(errors).filter(([field]) => left[field as keyof Details])));
  };

  const field = (name: keyof Details, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`field field-${name}`}>
      <span>{label}</span>
      <input
        name={name}
        value={details[name]}
        onChange={(event) => change(name, event.target.value)}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        {...extra}
      />
      {errors[name] && <em id={`${name}-error`}>{errors[name]}</em>}
    </label>
  );

  if (lines.length === 0 && !sending) {
    return (
      <div className="page-message">
        <title>Your bag | NOMAD Nepal</title>
        <h1>Your bag is empty</h1>
        <p>Add something from the shop and it lands here.</p>
        <Link to="/shop" className="button button-dark">Go to the shop</Link>
      </div>
    );
  }
  if (catalogStatus === 'loading' || addressView === 'loading') return <p className="page-message">Getting your bag…</p>;

  return (
    <div className="checkout">
      <title>Your order | NOMAD Nepal</title>
      <h1>Your order</h1>
      <section className="checkout-bag" aria-label="Your bag">
        <BagLines />
        <dl className="totals">
          <div><dt>Items</dt><dd>{formatNpr(subtotal)}</dd></div>
          <div><dt>{details.district ? `Delivery to ${details.district}` : 'Delivery'}</dt><dd>{delivery === 0 ? 'Free' : details.district ? formatNpr(delivery) : 'Choose district'}</dd></div>
          <div><dt>VAT 13%</dt><dd>{formatNpr(vat)}</dd></div>
          <div className="totals-sum"><dt>{details.district || delivery === 0 ? 'Total' : 'Total before delivery'}</dt><dd>{formatNpr(details.district || delivery === 0 ? total : total - delivery)}</dd></div>
        </dl>
        {subtotal < FREE_DELIVERY_FROM && <p className="muted">Add {formatNpr(FREE_DELIVERY_FROM - subtotal)} more and delivery is free.</p>}
      </section>

      <form className="checkout-form" ref={form} onSubmit={(event) => void placeOrder(event)} noValidate>
        <h2>Where should it go?</h2>
        {addressView === 'saved' && <div className="saved-address">
          <address><strong>{details.name}</strong>, {details.phone}<br />{streetLine(details)}<br />{details.municipality === details.district ? details.district : `${details.municipality}, ${details.district}`}{details.landmark && <><br />{landmarkLine(details.landmark)}</>}</address>
          <button type="button" className="text-button" onClick={() => setAddressView('form')}>Change</button>
        </div>}
        {addressView === 'form' && <div className="fields">
          {field('name', 'Full name', { autoComplete: 'name' })}
          {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '98XXXXXXXX' })}
          <label className="field field-district">
            <span>District</span>
            <select name="district" value={details.district} aria-invalid={Boolean(errors.district)} onChange={(event) => change('district', event.target.value)}>
              <option value="">Choose district</option>
              <optgroup label="Kathmandu Valley">{VALLEY_DISTRICTS.map((name) => <option key={name}>{name}</option>)}</optgroup>
              {Object.entries(NEPAL_DISTRICTS).map(([province, districts]) => (
                <optgroup label={province} key={province}>{districts.filter((name) => !VALLEY_DISTRICTS.includes(name)).map((name) => <option key={name}>{name}</option>)}</optgroup>
              ))}
            </select>
            {errors.district && <em>{errors.district}</em>}
          </label>
          {field('municipality', 'City or municipality', { autoComplete: 'address-level2' })}
          {field('street', 'Street or tole', { autoComplete: 'street-address' })}
          {field('ward', 'Ward (optional)', { inputMode: 'numeric', maxLength: 2 })}
          {field('landmark', 'Nearby landmark (optional)', { placeholder: 'Helps the rider find you' })}
        </div>}

        <fieldset className="payments">
          <legend>How will you pay?</legend>
          {payments.map(({ id, name, note }) => (
            <label key={id}>
              <input type="radio" name="payment" checked={payment === id} onChange={() => setPayment(id)} />
              <span><strong>{name}</strong>{payment === id && <small>{note}</small>}</span>
            </label>
          ))}
        </fieldset>

        {problem && <p className="error" role="alert">{problem}</p>}
        <button type="submit" className={`button button-red button-wide button-progress${sending ? ' is-busy' : ''}`} disabled={sending} aria-busy={sending}>
          {sending ? 'Placing your order…' : details.district || delivery === 0 ? `Place order, ${formatNpr(total)}` : 'Place order'}
        </button>
        <p className="muted">By placing this order you agree to our <Link to="/terms" target="_blank" rel="noopener">terms of service</Link> and <Link to="/returns" target="_blank" rel="noopener">returns policy</Link>. You can cancel from your order page until we confirm it.</p>
      </form>
    </div>
  );
}

export default CheckoutPage;
