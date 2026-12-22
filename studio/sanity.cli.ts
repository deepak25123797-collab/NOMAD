import { defineCliConfig } from 'sanity/cli';

/** Who is signed in to the shop. Cookies are shared between ports, so the shop's sign-in arrives here too. */
async function shopRole(cookie = '') {
  const response = await fetch(`http://localhost:${process.env.API_PORT ?? 3001}/api/auth/me`, { headers: { cookie } });
  if (!response.ok) return null;
  const { user } = await response.json() as { user: { role: string } };
  return user.role;
}

export default defineCliConfig({
  api: {
    projectId: 'mivmcb1n',
    dataset: 'production'
  },
  vite: {
    plugins: [{
      // Only the shop owner gets Studio. Online, server/index.ts does the same.
      name: 'owner-only',
      configureServer(server) {
        server.middlewares.use(async (request, response, next) => {
          if (!request.headers.accept?.includes('text/html')) return next();
          response.setHeader('Cache-Control', 'no-store');
          try {
            if (await shopRole(request.headers.cookie) === 'ADMIN') return next();
            response.writeHead(302, { Location: `http://${(request.headers.host ?? 'localhost').split(':')[0]}:5173/admin` }).end();
          } catch {
            response.writeHead(503, { 'Content-Type': 'text/plain' }).end('The shop is not running. Start both together with: npm run dev:all');
          }
        });
      }
    }]
  }
});
