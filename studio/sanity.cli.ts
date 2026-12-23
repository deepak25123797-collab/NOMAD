import { defineCliConfig } from 'sanity/cli';

export default defineCliConfig({
  api: {
    projectId: 'mivmcb1n',
    dataset: 'production'
  },
  vite: {
    // Studio's own sign-in talks to the shop's API through this address, as it does online.
    server: { proxy: { '/api': `http://localhost:${process.env.API_PORT ?? 3001}` } }
  }
});
