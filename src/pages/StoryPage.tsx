import { Link } from 'react-router-dom';
import Photo from '../components/Photo';
import Reveal from '../components/Reveal';
import Skeleton from '../components/Skeleton';
import { useCatalog } from '../store';

function StoryPage() {
  const { products, settings, status } = useCatalog();
  return (
    <Reveal ready={status !== 'loading'} placeholder={<Skeleton />}>
    <div className="story">
      <title>Our story | NOMAD Nepal</title>
      <div className="about">
        {settings.lookbookImage && <Photo src={settings.lookbookImage} alt="" sizes="(max-width: 900px) 100vw, 42vw" eager />}
        <div>
          <h1>{settings.storyHeading ?? 'Our story'}</h1>
          <p>{settings.storyBody ?? 'We design unisex clothes in Nepal and deliver them across the country.'}</p>
          <Link to="/shop" className="button button-dark">Go to the shop</Link>
        </div>
      </div>
      {products.length > 0 && <section>
        <h2>About each piece</h2>
        <ul className="notes">
          {products.map((product) => (
            <li key={product.id}>
              <Photo src={product.image} focus={product.focus} alt="" sizes="96px" />
              <div><h3><Link to={`/product/${product.slug}`}>{product.name}</Link></h3><p>{product.story}</p></div>
            </li>
          ))}
        </ul>
      </section>}
    </div>
    </Reveal>
  );
}

export default StoryPage;
