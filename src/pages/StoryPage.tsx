import { ArrowRight } from 'lucide-react';
import type { Product } from '../data';
import type { SanitySiteSettings } from '../sanity/settings';

type StoryPageProps = {
  products: Product[];
  onShop: () => void;
  settings: SanitySiteSettings | null;
};

function StoryPage({ products, onShop, settings }: StoryPageProps) {
  return (
    <section className="story-section story-page" id="story">
      <div className="story-intro">
        <p>{settings?.storyEyebrow ?? 'OUR DESIGN NOTES'}</p>
        <h2>{settings?.storyHeading ?? 'Made with purpose. Worn your way.'}</h2>
        <span>{settings?.storyBody ?? 'Every piece starts with a real moment: a changing forecast, a long day out, or the comfort of a favourite old layer. We design unisex clothes to be useful, easy to wear, and ready to become part of your own story.'}</span>
      </div>
      <div className="story-grid">
        {products.map((product, index) => (
          <article className="story-card" key={product.id}>
            <img src={product.image} alt={product.name} />
            <div>
              <p>{(settings?.storyDesignNoteLabel ?? 'DESIGN NOTE / {number}').replace('{number}', String(index + 1).padStart(2, '0'))}</p>
              <h3>{product.name}</h3>
              <span>{product.story}</span>
            </div>
          </article>
        ))}
      </div>
      <button className="story-shop-link" onClick={onShop}>{settings?.storyShopCta ?? 'EXPLORE ALL PIECES'} <ArrowRight /></button>
    </section>
  );
}

export default StoryPage;
