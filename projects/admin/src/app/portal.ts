export type Portal = 'admin' | 'vendor';

const KEY = 'ma-portal';
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

/**
 * The admin website and the vendor portal are the same files; the address decides which one shows:
 * vendor.mondalautomobiles.com is the vendor portal, anything else is the admin website.
 * In local development, open http://localhost:4200/?portal=vendor (remembered for that browser tab).
 */
export function detectPortal(
  where: Pick<Location, 'hostname' | 'search'> = location,
  store: Pick<Storage, 'getItem' | 'setItem'> | null = typeof sessionStorage === 'undefined' ? null : sessionStorage,
): Portal {
  if (where.hostname.startsWith('vendor.')) return 'vendor';
  if (!LOCAL_HOSTS.includes(where.hostname)) return 'admin';
  const asked = new URLSearchParams(where.search).get('portal');
  if (asked === 'vendor' || asked === 'admin') store?.setItem(KEY, asked);
  return store?.getItem(KEY) === 'vendor' ? 'vendor' : 'admin';
}

export const PORTAL: Portal = detectPortal();

/** Where people with the other kind of account should sign in. */
export const PORTAL_URLS: Record<Portal, string> = {
  admin: 'https://admin.mondalautomobiles.com',
  vendor: 'https://vendor.mondalautomobiles.com',
};
