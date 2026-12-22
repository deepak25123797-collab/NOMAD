// Online, Studio is part of the shop's own address. On a computer, it runs beside the shop on port 3333.
const studio = location.port === '5173' ? `http://${location.hostname}:3333/studio` : '/studio';

/** Takes the owner to Sanity, where items, website texts and orders are managed. */
function StudioLink({ className }: { className: string }) {
  return <a href={studio} target="_blank" rel="noreferrer" className={className}>Open Sanity</a>;
}

export default StudioLink;
