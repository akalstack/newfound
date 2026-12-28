import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { writeDataset } from '../src/collector/store.ts';
import { NOW, TOOLS } from './fixtures.ts';

// Runs the real server over stdio against a small data folder. No call here needs the network.
const client = new Client({ name: 'test', version: '1' });
beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'newfound-mcp-'));
  writeDataset(dir, NOW.toISOString(), TOOLS);
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['--import', 'tsx', 'src/mcp/server.ts'], env: { ...(process.env as Record<string, string>), NEWFOUND_DATA: dir } }));
});
afterAll(() => client.close());

const call = async (name: string, args: Record<string, unknown>) => {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { text: string }[])[0]!.text;
  return { isError: result.isError === true, text, data: result.isError ? null : JSON.parse(text) };
};

test('tools are listed, and their descriptions stay short', async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name)).toEqual(['lookup_tool', 'search_new_tools', 'list_trending', 'get_tool', 'find_newer_alternatives']);
  for (const t of tools) expect(t.description!.length, t.name).toBeLessThan(300);
  expect(client.getInstructions()!.slice(0, 512)).toMatch(/lookup_tool[\s\S]*search_new_tools/);
});
test('answers over stdio', async () => {
  expect((await call('search_new_tools', { query: 'PDF reader in Rust' })).data.results[0].repo).toBe('anomalyco/darkline');
  expect((await call('list_trending', { category: 'languages' })).data.results[0].repo).toBe('anomalyco/blood');
  expect((await call('get_tool', { repo: 'anomalyco/blood' })).data.tool.project_text.maturity_statements).not.toHaveLength(0);
});
test('bad arguments come back as readable errors', async () => {
  const bad = await call('list_trending', { category: 'nonsense' });
  expect(bad.isError).toBe(true);
  expect(bad.text).toMatch(/category/);
});
