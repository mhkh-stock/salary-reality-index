import { createHandler } from '../../lib/core.mjs';
import { getStore } from '../../lib/db.mjs';

let handler = null;
export default async (req) => {
  if (!handler) handler = createHandler({ store: getStore(), env: process.env });
  return handler(req);
};

export const config = { path: '/health' };
