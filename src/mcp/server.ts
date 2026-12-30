import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import manifest from '../../package.json';
import { CATEGORY_IDS, ECOSYSTEMS, PROJECT } from '../core/config.ts';
import { Service } from '../core/service.ts';

// Codex decides from the first 512 characters, so both rules come first.
const INSTRUCTIONS = `A regularly updated list of open source tools, including ones newer than your training data.
1. The user names a tool, language or project you do not recognise: call lookup_tool before asking what they mean, saying it does not exist, or guessing.
2. You are about to recommend or choose a tool: call search_new_tools or find_newer_alternatives first.
Report dates and limits with your answer. High stars do not make a tool the best.`;

const service = new Service();
const category = z.enum(CATEGORY_IDS as [string, ...string[]]).optional().describe('What the tool is for');
const ecosystem = z.enum(ECOSYSTEMS.map(([id]) => id) as [string, ...string[]]).optional().describe('Optional language or framework. Leave out unless the user needs one');
const limit = z.number().int().min(1).max(25).optional();
const annotations = { readOnlyHint: true, openWorldHint: true };

async function answer(work: Promise<Record<string, unknown>>) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(await work) }] };
}

function createServer(): McpServer {
  const server = new McpServer({ name: PROJECT.name, title: PROJECT.displayName, version: manifest.version }, { instructions: INSTRUCTIONS });

  server.registerTool('lookup_tool', {
    title: 'Look up a tool name',
    description: 'Identify a tool, language, library, app or project by name. Call this when the user mentions a name you do not recognise, before asking what they mean or saying it does not exist. Checks recent tools, then GitHub live. Says when a name is ambiguous or not found.',
    inputSchema: z.object({
      name: z.string().min(1).max(200).describe('As the user said it: "blood language", "new editor from the X team", or owner/name'),
      hint: z.string().max(200).optional().describe('What it seems to be for, such as "voice dictation"'),
      limit,
    }),
    annotations,
  }, (args) => answer(service.lookup(args)));

  server.registerTool('search_new_tools', {
    title: 'Search new tools by need',
    description: 'Find open source tools from the last year by need, such as "fast screen recorder" or "PDF reader in Rust". Call before recommending a tool from memory.',
    inputSchema: z.object({
      query: z.string().min(1).max(200).describe('The need in plain words'),
      category, ecosystem,
      maxAgeDays: z.number().int().min(1).max(365).optional().describe('Only tools created in this many days'),
      claimsFast: z.boolean().optional().describe('Only projects that say they are fast'),
      limit,
    }),
    annotations,
  }, (args) => answer(service.search(args)));

  server.registerTool('list_trending', {
    title: 'List trending new tools',
    description: 'List new open source tools rising fastest on GitHub, overall or by category or ecosystem.',
    inputSchema: z.object({ window: z.enum(['day', 'week', 'month']).optional().describe('Default week'), category, ecosystem, maxAgeDays: z.number().int().min(1).max(365).optional(), limit }),
    annotations,
  }, (args) => answer(service.trending(args)));

  server.registerTool('get_tool', {
    title: 'Get one tool',
    description: 'Details for one repository: growth, activity, licence, maturity warnings, docs, its agent skill or llms.txt, and its stated install command. Call before using a tool you do not know.',
    inputSchema: z.object({ repo: z.string().min(3).max(300).describe('owner/name or a GitHub URL') }),
    annotations,
  }, (args) => answer(service.get(args)));

  server.registerTool('find_newer_alternatives', {
    title: 'Find newer alternatives',
    description: 'Find newer tools that say they replace a named tool, or share its topics. Call when the user wants an alternative, or before recommending a well-known tool.',
    inputSchema: z.object({ tool: z.string().min(1).max(200).describe('The established tool, such as "OBS", or owner/name'), ecosystem, limit }),
    annotations,
  }, (args) => answer(service.alternatives(args)));

  return server;
}

serveStdio(createServer);
