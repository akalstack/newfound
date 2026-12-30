import { CodeBlock } from '@/components/code-block';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const SERVER = 'npx -y @akalstack/newfound';
const MCP_JSON = `{
  "mcpServers": {
    "newfound": {
      "command": "npx",
      "args": ["-y", "@akalstack/newfound"]
    }
  }
}`;

const SETUPS: { id: string; label: string; steps: { title: string; code: string }[] }[] = [
  { id: 'claude', label: 'Claude Code', steps: [
    { title: 'Skill', code: 'npx skills add akalstack/newfound -a claude-code' },
    { title: 'Or MCP server', code: `claude mcp add --scope user newfound -- ${SERVER}` } ] },
  { id: 'cursor', label: 'Cursor', steps: [
    { title: 'Skill', code: 'npx skills add akalstack/newfound -a cursor' },
    { title: 'Or MCP server, in ~/.cursor/mcp.json', code: MCP_JSON } ] },
  { id: 'codex', label: 'Codex', steps: [
    { title: 'Skill', code: 'npx skills add akalstack/newfound -a codex' },
    { title: 'Or MCP server', code: `codex mcp add newfound -- ${SERVER}` } ] },
  { id: 'other', label: 'Other', steps: [
    { title: 'MCP server, in your client’s config', code: MCP_JSON },
    { title: 'Or let the agent read the files', code: 'https://newfound.akalstack.com/llms.txt' } ] },
];

export function Setup() {
  return (
    <Tabs defaultValue={SETUPS[0]!.id}>
      <TabsList data-js aria-label="Agent">
        {SETUPS.map((s) => <TabsTrigger key={s.id} value={s.id}>{s.label}</TabsTrigger>)}
      </TabsList>
      {SETUPS.map((s) => (
        <TabsContent key={s.id} value={s.id} keepMounted className="pt-5">
          <h3 data-panel-name className="sr-only">{s.label}</h3>
          <div className="grid gap-5">
            {s.steps.map((step) => (
              <div key={step.title} className="min-w-0">
                <h4 className="mb-1.5 font-semibold">{step.title}</h4>
                <CodeBlock code={step.code} />
              </div>
            ))}
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
