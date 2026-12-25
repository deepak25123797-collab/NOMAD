import { createClient } from '@sanity/client';

export const sanityProjectId = import.meta.env.VITE_SANITY_PROJECT_ID ?? 'mivmcb1n';
export const sanityDataset = import.meta.env.VITE_SANITY_DATASET ?? 'production';

export const sanityClient = createClient({
  projectId: sanityProjectId,
  dataset: sanityDataset,
  apiVersion: '2025-02-19',
  useCdn: true,
  // A slow answer gives up and shows the "Try again" message instead of an endless wait.
  timeout: 20_000
});
