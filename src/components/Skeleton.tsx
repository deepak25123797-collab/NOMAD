/** A grey outline of a page, shown while it loads so the screen is never blank. */
function Skeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="skeleton-page" role="status" aria-busy="true" aria-label={label}>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line skeleton-short" />
      <div className="skeleton skeleton-block" />
    </div>
  );
}

export default Skeleton;
