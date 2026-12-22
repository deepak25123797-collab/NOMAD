import { useEffect, useRef } from 'react';
import { useToast } from '@sanity/ui/toast';
import { useClient } from 'sanity';
import { useRouter } from 'sanity/router';
import { API_VERSION } from '../categories';

// Online, Studio and the shop share one address. On a computer, the shop runs beside it on port 5173.
const admin = location.port === '3333' ? `http://${location.hostname}:5173/admin` : '/admin';

/**
 * The Orders tab: the shop's own orders and customers pages. They live in the shop's private database, because
 * anyone can read what is in this Sanity dataset. That is also why it asks for the shop sign-in.
 */
export function ShopAdmin() {
  const frame = useRef<HTMLIFrameElement>(null);
  const { navigateIntent } = useRouter();
  const client = useClient({ apiVersion: API_VERSION });
  const { push } = useToast();

  // Pressing an item in an order opens it here in Studio.
  useEffect(() => {
    const open = async ({ source, data }: MessageEvent<{ nomadItem?: unknown } | null>) => {
      const id = data?.nomadItem;
      if (source !== frame.current?.contentWindow || typeof id !== 'string') return;
      const exists = await client.fetch<boolean>('count(*[_type == "product" && _id == $id]) > 0', { id }, { perspective: 'raw' }).catch(() => true);
      if (exists) navigateIntent('edit', { id, type: 'product' });
      else push({ status: 'warning', title: 'This item was deleted.' });
    };
    const listen = (event: MessageEvent) => void open(event);
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [client, navigateIntent, push]);

  return <iframe ref={frame} src={admin} title="Orders and customers" allow="clipboard-write" style={{ display: 'block', width: '100%', height: '100%', border: 0, background: '#fff' }} />;
}
