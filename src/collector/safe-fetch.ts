import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, bits, 'ipv4');
// Only global unicast IPv6 (2000::/3) is allowed, minus the ranges inside it that can reach IPv4 or are for documentation.
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) blocked.addSubnet(net, bits, 'ipv6');
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  return family === 6 && globalV6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
}

// The address that was checked is the one connected to, so a changing DNS answer cannot slip past.
const publicLookup: LookupFunction = (host, options, callback) => {
  dnsLookup(host, { ...options, all: true }, (error, found) => {
    const addresses = (found ?? []) as LookupAddress[];
    if (error) return callback(error, '', 0);
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) return callback(new Error('address is not public'), '', 0);
    if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses);
    callback(null, addresses[0]!.address, addresses[0]!.family);
  });
};

export interface Fetched { url: string; type: string; body: Buffer }

/** GET for addresses chosen by strangers: HTTPS on port 443, public addresses, few redirects, limited size and time. */
export async function safeFetch(input: string, limits: { maxBytes: number; timeoutMs?: number; redirects?: number }): Promise<Fetched> {
  const signal = AbortSignal.timeout(limits.timeoutMs ?? 10_000);
  let url = new URL(input);
  for (let hop = 0; hop <= (limits.redirects ?? 3); hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (url.protocol !== 'https:' || url.port || url.username || url.password) throw new Error('address is not plain HTTPS');
    if (isIP(host) && !isPublicAddress(host)) throw new Error('address is not public');
    const result = await once(url, limits.maxBytes, signal);
    if (typeof result !== 'string') return result;
    url = new URL(result, url);
  }
  throw new Error('too many redirects');
}

function once(url: URL, maxBytes: number, signal: AbortSignal): Promise<Fetched | string> {
  return new Promise((resolve, reject) => {
    const req = request(url, { lookup: publicLookup, signal, agent: false, headers: { 'user-agent': 'newfound-icons', accept: 'image/*,text/html;q=0.8', 'accept-encoding': 'identity' } }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy();
        return resolve(res.headers.location);
      }
      if (status !== 200 || Number(res.headers['content-length'] ?? 0) > maxBytes) {
        res.destroy();
        return reject(new Error(status === 200 ? 'too large' : `HTTP ${status}`));
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) res.destroy(new Error('too large'));
        else chunks.push(chunk);
      });
      res.on('end', () => resolve({ url: url.href, type: String(res.headers['content-type'] ?? ''), body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}
