import { Link } from 'react-router-dom';
import Photo from '../components/Photo';
import ProductCard from '../components/ProductCard';
import { isSoldOut } from '../data';
import { FREE_DELIVERY_FROM, formatNpr, OUTSIDE_DELIVERY, VALLEY_DELIVERY } from '../lib/pricing';
import { useCatalog, useSections } from '../store';

function HomePage() {
  const { products, settings, status } = useCatalog();
  // Things you can buy come first. Within that, newest first as Sanity returns them.
  const featured = products
    .filter((product) => product.isNew)
    .toSorted((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)))
    .slice(0, 8);
  const sections = useSections();

  return (
    <>
      <title>NOMAD Nepal | Unisex clothes, delivered across Nepal</title>
      <section className="hero">
        <Photo src={settings.homeHeroImage ?? ''} alt={settings.homeHeroImageAlt ?? ''} sizes="100vw" eager />
        <div>
          <h1>{settings.homeHeroTitle ?? 'Clothes for getting around Nepal'}</h1>
          {settings.homeHeroEyebrow && <p>{settings.homeHeroEyebrow}</p>}
          <Link to="/shop" className="button button-white">{settings.homeHeroCta ?? 'Shop everything'}</Link>
        </div>
      </section>

      <section className="band" aria-labelledby="new-in">
        <div className="heading-row">
          <h2 id="new-in">{settings.homeArrivalsTitle ?? 'New in'}</h2>
          <Link to="/new-arrivals">View all</Link>
        </div>
        <div className="grid">
          {status === 'loading' && [1, 2, 3, 4].map((key) => <div className="card-loading" key={key} />)}
          {featured.map((product) => <ProductCard product={product} key={product.id} />)}
        </div>
      </section>

      {sections.length > 0 && <section className="band" aria-labelledby="sections">
        <div className="heading-row"><h2 id="sections">Shop by section</h2></div>
        <ul className="tiles">
          {sections.map(({ name, slug, items }) => (
            <li key={slug}>
              <Link to={`/shop/${slug}`}>
                <Photo src={items[0].image} focus={items[0].focus} alt="" sizes="(max-width: 700px) 60vw, 33vw" />
                <strong>{name}</strong>
                <span>{items.length} {items.length === 1 ? 'item' : 'items'}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>}

      <dl className="promises">
        <div><dt>Delivered across Nepal</dt><dd>{formatNpr(VALLEY_DELIVERY)} in Kathmandu Valley, {formatNpr(OUTSIDE_DELIVERY)} elsewhere. Free over {formatNpr(FREE_DELIVERY_FROM)}.</dd></div>
        <div><dt>Pay your way</dt><dd>Cash when it arrives{settings.esewaNumber && ', eSewa'}{settings.khaltiNumber && ', Khalti'}.</dd></div>
        <div><dt>Change your mind</dt><dd>Cancel online until we confirm your order. <Link to="/track">Find your order</Link></dd></div>
      </dl>

      {settings.storyBody && <section className="about">
        {settings.lookbookImage && <Photo src={settings.lookbookImage} alt="" sizes="(max-width: 900px) 100vw, 50vw" />}
        <div>
          <h2>{settings.lookbookTitle ?? settings.storyHeading ?? 'Our story'}</h2>
          <p>{settings.storyBody}</p>
          <Link to="/story" className="button button-line">Read our story</Link>
        </div>
      </section>}
    </>
  );
}

export default HomePage;
