/**
 * The first page in Studio: what needs the owner today, then every item's stock. Orders and password requests come
 * from the shop's own API (they are private, so not in Sanity); items and website texts come from Sanity.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AddIcon } from '@sanity/icons/Add';
import { BasketIcon } from '@sanity/icons/Basket';
import { EditIcon } from '@sanity/icons/Edit';
import { LaunchIcon } from '@sanity/icons/Launch';
import { Box, Button, Card, Container, Flex, Heading, Spinner, Stack, Text } from '@sanity/ui';
import { useClient, useWorkspace } from 'sanity';
import { useRouter } from 'sanity/router';
import { API_VERSION } from '../categories';
import { PlateCount } from './Brand';

type Item = { _id: string; title?: string; category?: string; isActive?: boolean; quantities?: Array<number | null>; image?: string };
type Settings = { _id: string; esewaCode?: string; khaltiCode?: string; contactPhone?: string; whatsappNumber?: string; returnsPolicy?: string; businessName?: string } | null;
type Waiting = { orders: number; passwords: number; sanityToken: 'missing' | 'working' | 'rejected' | 'unchecked' };
type Data = { items: Item[]; settings: Settings; drafts: number };

const LOW = 3;
const itemsQuery = `*[_type == "product"] | order(title asc) {
  _id, title, category, isActive,
  "quantities": colorVariants[].stockBySize[].quantity,
  "image": colorVariants[0].image.asset._ref
}`;
const settingsQuery = '*[_type == "siteSettings"][0]{ _id, esewaCode, khaltiCode, contactPhone, whatsappNumber, returnsPolicy, businessName }';
const draftsQuery = 'count(*[_type == "product" && _id in path("drafts.**")])';

const shopAddress = location.port === '3333' ? `http://${location.hostname}:5173/` : '/';
const stockOf = (item: Item) => (item.quantities ?? []).reduce<number>((sum, quantity) => sum + (quantity ?? 0), 0);
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** A Sanity image reference turned into a small picture address. */
function thumbnail(ref: string | undefined, projectId: string, dataset: string) {
  const match = ref?.match(/^image-([a-f0-9]+)-(\d+x\d+)-(\w+)$/);
  return match ? `https://cdn.sanity.io/images/${projectId}/${dataset}/${match[1]}-${match[2]}.${match[3]}?w=96&h=96&fit=crop&auto=format` : undefined;
}

function greeting(now: Date) {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** One thing that needs the owner: a count on a plate, what it means, and the button that deals with it. */
type TaskProps = { id: string; count: ReactNode; quiet?: boolean; title: string; detail?: string; action?: ReactNode };
function Task({ count, quiet, title, detail, action, first }: Omit<TaskProps, 'id'> & { first: boolean }) {
  return (
    <Card padding={4} borderTop={!first}>
      <Flex align="center" gap={4} wrap="wrap">
        <PlateCount quiet={quiet}>{count}</PlateCount>
        <Stack gap={2} flex={1} style={{ minWidth: 220 }}>
          <Text weight="semibold">{title}</Text>
          {detail && <Text size={1} muted>{detail}</Text>}
        </Stack>
        {action}
      </Flex>
    </Card>
  );
}

export function Today() {
  const client = useClient({ apiVersion: API_VERSION });
  const { basePath, projectId, dataset } = useWorkspace();
  const { navigateIntent, navigateUrl } = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [failed, setFailed] = useState('');
  const [now] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      const published = client.withConfig({ perspective: 'published' });
      const [items, settings, drafts] = await Promise.all([
        published.fetch<Item[]>(itemsQuery),
        published.fetch<Settings>(settingsQuery),
        client.withConfig({ perspective: 'raw' }).fetch<number>(draftsQuery),
      ]);
      setData({ items, settings, drafts });
      setFailed('');
    } catch {
      setFailed('Items did not load. Check the internet connection, then reload the page.');
    }
    // The shop's own numbers. Without them the page still shows the items.
    const answer = await fetch('/api/admin/waiting', { credentials: 'same-origin' }).catch(() => null);
    setWaiting(answer?.ok ? await answer.json() as Waiting : null);
  }, [client]);

  useEffect(() => {
    void load();
    // Stay current while the page is open: item changes arrive straight away, orders are checked every minute.
    const changes = client.listen('*[_type in ["product", "siteSettings"]]', {}, { visibility: 'query', includeResult: false })
      .subscribe({ next: () => void load(), error: () => undefined });
    const timer = setInterval(() => void load(), 60_000);
    return () => { changes.unsubscribe(); clearInterval(timer); };
  }, [client, load]);

  const openTool = (tool: string) => navigateUrl({ path: `${basePath}/${tool}` });
  const editItem = (id: string) => navigateIntent('edit', { id: id.replace(/^drafts\./, ''), type: 'product' });

  const view = useMemo(() => {
    if (!data) return null;
    const live = data.items.filter((item) => !item._id.startsWith('drafts.'));
    const shown = live.filter((item) => item.isActive !== false);
    const soldOut = shown.filter((item) => stockOf(item) === 0);
    const low = shown.filter((item) => stockOf(item) > 0 && stockOf(item) <= LOW);
    const hidden = live.filter((item) => item.isActive === false);
    const s = data.settings;
    const missing = [
      !s?.esewaCode && 'eSewa QR code', !s?.khaltiCode && 'Khalti QR code', !s?.contactPhone && 'phone',
      !s?.whatsappNumber && 'WhatsApp number', !s?.returnsPolicy && 'returns text', !s?.businessName && 'business name',
    ].filter(Boolean) as string[];
    // Sold out first, then running low, then the rest by how many are left.
    const rank = (item: Item) => (item.isActive === false ? 3 : stockOf(item) === 0 ? 0 : stockOf(item) <= LOW ? 1 : 2);
    const table = [...live].sort((a, b) => rank(a) - rank(b) || stockOf(a) - stockOf(b) || String(a.title).localeCompare(String(b.title)));
    return { live, shown, soldOut, low, hidden, missing, table };
  }, [data]);

  const names = (items: Item[]) => items.slice(0, 3).map((item) => item.title).join(', ') + (items.length > 3 ? ` and ${items.length - 3} more` : '');

  const tasks: TaskProps[] = [];
  if (view && waiting) {
    if (waiting.orders > 0) tasks.push({ id: 'orders', count: waiting.orders, title: `${plural(waiting.orders, 'new order', 'new orders')} to confirm`, detail: "Call or message the customer, then mark the order confirmed.", action: <Button icon={BasketIcon} text="Open orders" tone="primary" onClick={() => openTool('orders')} /> });
    if (waiting.passwords > 0) tasks.push({ id: 'passwords', count: waiting.passwords, title: `${plural(waiting.passwords, 'customer has', 'customers have')} asked for a new password`, detail: "Make one for them in Customers and send it by WhatsApp.", action: <Button text="Open customers" mode="ghost" onClick={() => openTool('orders')} /> });
    if (waiting.sanityToken === 'rejected' || waiting.sanityToken === 'missing') tasks.push({ id: 'token', count: "!", title: "Orders cannot change stock right now", detail: "Sanity refused the shop's key. Start the shop on your computer with npm run dev: it makes a new key by itself." });
  }
  if (view) {
    if (view.soldOut.length) tasks.push({ id: 'soldout', count: view.soldOut.length, title: `${plural(view.soldOut.length, 'item is', 'items are')} sold out`, detail: `${names(view.soldOut)}. Customers can see them but not buy them.`, action: <Button icon={EditIcon} text="Add stock" mode="ghost" onClick={() => editItem(view.soldOut[0]._id)} /> });
    if (view.low.length) tasks.push({ id: 'low', count: view.low.length, title: `${plural(view.low.length, 'item is', 'items are')} running low`, detail: `${names(view.low)}: ${LOW} or fewer left.`, action: <Button icon={EditIcon} text="Add stock" mode="ghost" onClick={() => editItem(view.low[0]._id)} /> });
    if (view.missing.length && data?.settings !== undefined) tasks.push({ id: 'website', count: view.missing.length, title: "Website details are missing", detail: `Add the ${view.missing.join(', ')}.`, action: <Button icon={EditIcon} text="Edit website content" mode="ghost" onClick={() => navigateIntent('edit', { id: data?.settings?._id ?? 'siteSettings', type: 'siteSettings' })} /> });
    if (data && data.drafts > 0) tasks.push({ id: 'drafts', quiet: true, count: data.drafts, title: `${plural(data.drafts, 'item has', 'items have')} changes that are not published`, detail: "Customers see the last published version until you press Publish." });
    if (view.hidden.length) tasks.push({ id: 'hidden', quiet: true, count: view.hidden.length, title: `${plural(view.hidden.length, 'item is', 'items are')} hidden from the shop`, detail: `${names(view.hidden)}. Turn on "Show in the shop" when they are ready.` });
  }

  return (
    <Box height="fill" overflow="auto">
      <Box paddingX={[4, 5, 6]} paddingY={[5, 6]}>
      <Container width={2}>
        <Stack gap={6}>
          <Flex align="flex-end" justify="space-between" gap={4} wrap="wrap">
            <Stack gap={3}>
              <Text size={1} muted>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
              <Heading as="h1" size={4}>{greeting(now)}</Heading>
            </Stack>
            <Flex gap={2} wrap="wrap">
              <Button icon={AddIcon} text="Add an item" mode="ghost" onClick={() => navigateIntent('create', { type: 'product' })} />
              <Button as="a" href={shopAddress} target="_blank" rel="noopener" iconRight={LaunchIcon} text="Open the shop" mode="ghost" style={{ textDecoration: 'none' }} />
            </Flex>
          </Flex>

          {failed && <Card tone="critical" padding={4} radius={2}><Text size={1}>{failed}</Text></Card>}

          <Stack gap={3}>
            <Heading as="h2" size={1}>Needs you</Heading>
            <Card radius={3} border overflow="hidden">
              {!view
                ? <Flex padding={5} justify="center"><Spinner muted /></Flex>
                : tasks.length
                  ? tasks.map(({ id, ...task }, index) => <Task key={id} {...task} first={index === 0} />)
                  : <Box padding={5}><Text muted>Nothing needs you right now. New orders show up here as they come in.</Text></Box>}
            </Card>
            {view && !waiting && <Text size={1} muted>Orders and password requests could not be checked. They show up once the shop answers.</Text>}
          </Stack>

          {view && (
            <Stack gap={3}>
              <Flex align="baseline" justify="space-between" gap={3}>
                <Heading as="h2" size={1}>Stock</Heading>
                <Text size={1} muted>{plural(view.shown.length, 'item', 'items')} in the shop, {view.live.reduce((sum, item) => sum + stockOf(item), 0)} pieces</Text>
              </Flex>
              <Card radius={3} border overflow="hidden">
                {view.table.length === 0
                  ? <Box padding={5}><Text muted>No items yet. Press "Add an item" to make the first one.</Text></Box>
                  : view.table.map((item, index) => {
                    const left = stockOf(item);
                    const status = item.isActive === false ? 'Hidden' : left === 0 ? 'Sold out' : left <= LOW ? 'Running low' : '';
                    const picture = thumbnail(item.image, projectId, dataset);
                    return (
                      <Card key={item._id} as="button" type="button" padding={3} onClick={() => editItem(item._id)} __unstable_focusRing
                        style={{ width: '100%', textAlign: 'left', cursor: 'pointer', borderTop: index > 0 ? '1px solid var(--card-border-color)' : undefined }}>
                        <Flex align="center" gap={3}>
                          <Box style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 3, overflow: 'hidden', background: 'var(--card-muted-bg-color, var(--card-border-color))' }}>
                            {picture && <img src={picture} alt="" width={40} height={40} style={{ display: 'block', objectFit: 'cover' }} />}
                          </Box>
                          <Stack gap={2} flex={1} style={{ minWidth: 0 }}>
                            <Text weight="medium" textOverflow="ellipsis">{item.title ?? 'Untitled item'}</Text>
                            <Text size={1} muted textOverflow="ellipsis">{item.category ?? 'No category'}</Text>
                          </Stack>
                          {status && <Text size={1} weight="semibold" style={{ color: status === 'Hidden' ? undefined : 'var(--card-badge-critical-fg-color, #b8141f)' }} muted={status === 'Hidden'}>{status}</Text>}
                          <Box style={{ width: 64, textAlign: 'right' }}>
                            <Text weight="semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>{left}</Text>
                          </Box>
                        </Flex>
                      </Card>
                    );
                  })}
              </Card>
            </Stack>
          )}
        </Stack>
      </Container>
      </Box>
    </Box>
  );
}
