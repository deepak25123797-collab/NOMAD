import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { LeaveIcon } from '@sanity/icons/Leave';
import { Box, Button, Card, Flex, Heading, Spinner, Stack, Text, TextInput } from '@sanity/ui';
import type { LayoutProps, NavbarProps } from 'sanity';
import { PlateLogo } from './Brand';

type ShopUser = { name: string; username: string; role: 'ADMIN' | 'CUSTOMER' };
type State = { kind: 'checking' } | { kind: 'signedOut' } | { kind: 'customer'; user: ShopUser } | { kind: 'admin'; user: ShopUser } | { kind: 'offline' };

/** The shop's own API. Online, Studio and the shop share one address; on a computer, Studio's server passes /api on. */
async function shop<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<{ status: number; data: T | null }> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, data: response.status === 204 ? null : await response.json().catch(() => null) as T | null };
}

/** Who is signed in, and how to log out. Given by the sign-in below to Studio's top bar. */
const ShopSession = createContext<{ user: ShopUser; logOut: () => void } | null>(null);

/** Studio's own top bar, with the shop admin's name and a Log out button at its right end. */
export function ShopNavbar(props: NavbarProps) {
  const session = useContext(ShopSession);
  return (
    <Flex align="center" style={{ borderBottom: '1px solid var(--card-border-color)' }}>
      <Box flex={1} style={{ minWidth: 0 }}>{props.renderDefault(props)}</Box>
      {session && (
        <Flex align="center" gap={2} paddingX={3}>
          <Text size={1} muted textOverflow="ellipsis" title={`Signed in as ${session.user.username}`}>{session.user.name}</Text>
          <Button icon={LeaveIcon} text="Log out" tone="critical" mode="ghost" fontSize={1} padding={2} onClick={session.logOut} />
        </Flex>
      )}
    </Flex>
  );
}

/**
 * Studio is the shop owner's one place: items, website texts, orders and customers. Before any of it shows,
 * the owner signs in here with the shop's admin account. The shop's server checks that same sign-in on every
 * order and customer request, so this screen is a door, not the lock.
 */
export function ShopSignIn(props: LayoutProps) {
  const [state, setState] = useState<State>({ kind: 'checking' });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    try {
      const { status, data } = await shop<{ user: ShopUser }>('GET', '/auth/me');
      if (status === 200 && data?.user) setState({ kind: data.user.role === 'ADMIN' ? 'admin' : 'customer', user: data.user });
      else if (status === 401) setState({ kind: 'signedOut' });
      else setState((now) => now.kind === 'admin' ? now : { kind: 'offline' });
    } catch {
      // A dropped connection keeps an open Studio open.
      setState((now) => now.kind === 'admin' ? now : { kind: 'offline' });
    }
  }, []);

  useEffect(() => {
    void check();
    // A sign-in that ran out, or a sign-out in another tab, is noticed when the owner comes back to this one.
    const again = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [check]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setProblem('');
    try {
      const { status, data } = await shop<{ user?: ShopUser; error?: string }>('POST', '/auth/login', {
        username: String(form.get('username') ?? '').trim(), password: String(form.get('password') ?? '')
      });
      if (status === 200 && data?.user) setState({ kind: data.user.role === 'ADMIN' ? 'admin' : 'customer', user: data.user });
      else setProblem(data?.error ?? 'Could not sign in. Please try again.');
    } catch {
      setProblem('The shop could not be reached. On a computer, start everything with: npm run dev:all');
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await shop('POST', '/auth/logout').catch(() => undefined);
    setState({ kind: 'signedOut' });
  };

  if (state.kind === 'admin') {
    return (
      <ShopSession.Provider value={{ user: state.user, logOut: () => void signOut() }}>
        {props.renderDefault(props)}
      </ShopSession.Provider>
    );
  }

  return (
    <Card tone="transparent" style={{ height: '100%', overflow: 'auto' }}>
    <Flex align="center" justify="center" direction="column" gap={5} style={{ minHeight: '100%' }} padding={4}>
      <PlateLogo size={22} />
      <Card padding={[4, 5]} radius={3} border style={{ width: '100%', maxWidth: 400 }}>
        {state.kind === 'checking'
          ? <Flex justify="center"><Spinner muted /></Flex>
          : (
            <Stack gap={5}>
              <Stack gap={3}>
                <Heading as="h1" size={3}>Shop admin</Heading>
                <Text muted>Sign in with the shop owner's account. Items, website texts, orders and customers are all here.</Text>
              </Stack>
              {state.kind === 'offline' && <Card tone="caution" padding={3} radius={2}><Text size={1}>The shop is not answering. On a computer, start everything with: npm run dev:all</Text></Card>}
              {state.kind === 'customer' && <Card tone="caution" padding={3} radius={2}><Text size={1}>You are signed in as <strong>{state.user.username}</strong>, a customer account. Sign in with the shop owner's account.</Text></Card>}
              <form onSubmit={(event) => void signIn(event)}>
                <Stack gap={4}>
                  <Stack gap={2}>
                    <Text as="label" htmlFor="shop-username" size={1} weight="medium">Username or email</Text>
                    <TextInput id="shop-username" name="username" autoComplete="username" autoCapitalize="none" />
                  </Stack>
                  <Stack gap={2}>
                    <Text as="label" htmlFor="shop-password" size={1} weight="medium">Password</Text>
                    <TextInput id="shop-password" name="password" type="password" autoComplete="current-password" />
                  </Stack>
                  {problem && <Card tone="critical" padding={3} radius={2} role="alert"><Text size={1}>{problem}</Text></Card>}
                  <Button type="submit" tone="primary" text={busy ? 'Signing in…' : 'Sign in'} disabled={busy} padding={4} />
                </Stack>
              </form>
            </Stack>
          )}
      </Card>
      <Text size={1} muted>Only the shop owner's account can open this page.</Text>
    </Flex>
    </Card>
  );
}
