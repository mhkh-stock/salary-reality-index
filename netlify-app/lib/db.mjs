// Netlify Database wiring. getDatabase() creates a NEW pool per call, so
// cache one per function instance. NETLIFY_DB_URL is injected by Netlify
// (production branch on prod deploys, a forked branch on previews).
import { getDatabase } from '@netlify/database';
import { createPgStore } from './store-pg.mjs';

let store = null;
export function getStore() {
  if (!store) {
    const db = getDatabase();
    store = createPgStore((text, params) => db.pool.query(text, params));
  }
  return store;
}
