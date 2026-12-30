import { parseArgs } from 'node:util';
import { CATEGORY_IDS, ECOSYSTEMS } from '../core/config.ts';
import { Service } from '../core/service.ts';
import type { WindowId } from '../core/types.ts';

const HELP = `Newfound: a fresh list of new and trending open source tools, searchable by name or by need.

  lookup <name> [--hint <what it is>]     Identify a name you do not recognise
  search <need in plain words>            Find new tools by need
  trending                                Tools rising fastest
  show <owner/name>                       One tool: signals, limits, docs, install text
  alternatives <tool>                     Newer tools that replace or resemble one

Options: --category <id> --ecosystem <id> --window day|week|month --max-age <days>
         --claims-fast --limit <n> --offline (lookup: skip the live GitHub search)

Categories: ${CATEGORY_IDS.join(', ')}
Ecosystems: ${ECOSYSTEMS.map(([id]) => id).join(', ')}
`;

async function main(): Promise<unknown> {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      hint: { type: 'string' }, category: { type: 'string' }, ecosystem: { type: 'string' }, window: { type: 'string' }, 'max-age': { type: 'string' },
      'claims-fast': { type: 'boolean' }, limit: { type: 'string' }, offline: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, ...rest] = positionals;
  const text = rest.join(' ').trim();
  const number = (name: string, raw: string | undefined, max: number) => {
    if (raw === undefined) return undefined;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > max) throw new Error(`--${name} must be a whole number from 1 to ${max}`);
    return value;
  };
  const limit = number('limit', v.limit, 25);
  const maxAgeDays = number('max-age', v['max-age'], 365);
  if (v.window && !['day', 'week', 'month'].includes(v.window)) throw new Error('--window must be day, week or month');
  const shared = { ...(limit ? { limit } : {}), ...(v.ecosystem ? { ecosystem: v.ecosystem } : {}) };
  const filters = { ...shared, ...(v.category ? { category: v.category } : {}), ...(maxAgeDays ? { maxAgeDays } : {}), ...(v['claims-fast'] ? { claimsFast: true } : {}) };
  const service = new Service();
  if (v.help || !command) return HELP;
  if (command !== 'trending' && !text) throw new Error(`${command} needs a value. Run with --help.`);
  switch (command) {
    case 'lookup': return service.lookup({ name: text, live: !v.offline, ...(v.hint ? { hint: v.hint } : {}), ...(limit ? { limit } : {}) });
    case 'search': return service.search({ query: text, ...filters });
    case 'trending': return service.trending({ ...filters, ...(v.window ? { window: v.window as WindowId } : {}) });
    case 'show': return service.get({ repo: text });
    case 'alternatives': return service.alternatives({ tool: text, ...shared });
    default: throw new Error(`Unknown command "${command}". Run with --help.`);
  }
}

main().then(
  (out) => process.stdout.write(typeof out === 'string' ? out : `${JSON.stringify(out, null, 1)}\n`),
  (error: Error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  },
);
