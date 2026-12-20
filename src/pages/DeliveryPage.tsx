import { Link } from 'react-router-dom';
import { FREE_DELIVERY_FROM, formatNpr, OUTSIDE_DELIVERY, VALLEY_DELIVERY } from '../lib/pricing';
import { useCatalog } from '../store';

function DeliveryPage() {
  const { returnsPolicy, esewaNumber, khaltiNumber } = useCatalog((state) => state.settings);
  const wallets = [esewaNumber && 'eSewa', khaltiNumber && 'Khalti'].filter(Boolean).join(' or ');
  return (
    <div className="narrow">
      <title>Delivery and payment | NOMAD Nepal</title>
      <h1>Delivery and payment</h1>
      <h2>What delivery costs</h2>
      <dl className="facts facts-large">
        <div><dt>Kathmandu, Lalitpur, Bhaktapur</dt><dd>{formatNpr(VALLEY_DELIVERY)}</dd></div>
        <div><dt>All other districts</dt><dd>{formatNpr(OUTSIDE_DELIVERY)}</dd></div>
        <div><dt>Items worth {formatNpr(FREE_DELIVERY_FROM)} or more</dt><dd>Free</dd></div>
      </dl>
      <h2>How to order</h2>
      <ol className="numbered">
        <li>Tap + on any item and pick your size. It goes into your bag.</li>
        <li>Tap “Order now” and tell us where to bring it. Next time we remember your address.</li>
        <li>Pay in cash when it arrives{wallets && `, or with ${wallets} straight after ordering`}.</li>
      </ol>
      <h2>Paying</h2>
      <p>Cash on delivery works everywhere we deliver. {wallets && `You can also pay with ${wallets}: choose it at checkout, and your order page shows how to pay. We check each payment ourselves before marking it as paid.`} 13% VAT is added to the price of the items at checkout.</p>
      <h2>Cancelling</h2>
      <p>You can cancel on <Link to="/track">your order page</Link> until we confirm the order.</p>
      {returnsPolicy && <><h2>Returns and exchanges</h2><p className="prose">{returnsPolicy}</p></>}
    </div>
  );
}

export default DeliveryPage;
