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
};

function Photo({ src, alt, sizes, focus, className, eager = false }: PhotoProps) {
  if (!src) return alt
    ? <span className={`photo-missing ${className ?? ''}`} role="img" aria-label={alt} />
    : <span className={`photo-missing ${className ?? ''}`} aria-hidden="true" />;
  const style: CSSProperties | undefined = focus ? { objectPosition: focus } : undefined;
  return (
    <img
      src={resized(src, 720)}
      srcSet={WIDTHS.map((width) => `${resized(src, width)} ${width}w`).join(', ')}
      sizes={sizes}
      alt={alt}
      className={className}
      style={style}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
    />
  );
}

export default Photo;
