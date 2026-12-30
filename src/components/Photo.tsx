import { useState } from 'react';
import type { CSSProperties } from 'react';

const WIDTHS = [240, 360, 480, 720, 960, 1400];

const resized = (url: string, width: number) =>
  url.startsWith('https://cdn.sanity.io/') ? `${url}?w=${width}&fit=max&auto=format&q=75` : url;

type PhotoProps = {
  src: string;
  alt: string;
  /** How wide the photo is shown, so phones download a small file. */
  sizes: string;
  focus?: string;
  className?: string;
  eager?: boolean;
  /** Pairs this photo with a photo on the next page, so the browser can grow one into the other. */
  transitionName?: string;
};

function Photo({ src, alt, sizes, focus, className, eager = false, transitionName }: PhotoProps) {
  // Until the file arrives the photo is see-through over the shimmering grey, then it fades in where the grey was.
  const [arrived, setArrived] = useState('');
  if (!src) return alt
    ? <span className={`photo-missing ${className ?? ''}`} role="img" aria-label={alt} />
    : <span className={`photo-missing ${className ?? ''}`} aria-hidden="true" />;
  const style: CSSProperties | undefined = focus || transitionName
    ? { ...(focus && { objectPosition: focus }), ...(transitionName && { viewTransitionName: transitionName }) }
    : undefined;
  return (
    <img
      src={resized(src, 720)}
      srcSet={WIDTHS.map((width) => `${resized(src, width)} ${width}w`).join(', ')}
      sizes={sizes}
      alt={alt}
      className={`photo${arrived === src ? '' : ' photo-wait'}${className ? ` ${className}` : ''}`}
      onLoad={() => setArrived(src)}
      onError={() => setArrived(src)}
      // A photo already in the browser's cache can finish before React listens for it.
      ref={(image) => { if (image?.complete && arrived !== src) setArrived(src); }}
      style={style}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
    />
  );
}

export default Photo;
