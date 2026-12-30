import { Button } from '@/components/ui/button';

/** A command with a copy button. client/copy.ts listens for the button, so this needs no hydration. */
export function CodeBlock({ code }: { code: string }) {
  return (
    <div data-code className="flex items-stretch rounded-md border-2 border-ink bg-field">
      <pre tabIndex={0} className="min-w-0 flex-1 self-center px-3 py-2.5 font-mono text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere"><code>{code}</code></pre>
      <Button data-js data-copy className="min-w-22 self-stretch rounded-none border-0 focus-visible:outline-offset-4"><span aria-live="polite">Copy</span></Button>
    </div>
  );
}
