// Online, Studio is part of the shop's own address. On a computer, it runs beside the shop on port 3333.
export const studioUrl = location.port === '5173' ? `http://${location.hostname}:3333/studio` : '/studio';

/** Takes the owner to Sanity Studio, the one place where items, website texts, orders and customers are managed. */
function StudioLink({ className, label = 'Open Studio' }: { className?: string; label?: string }) {
  return <a href={studioUrl} className={className}>{label}</a>;
}

export default StudioLink;
