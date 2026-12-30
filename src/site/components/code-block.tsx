import { Button } from '@/components/ui/button';

/** A command with a copy button. client/copy.ts listens for the button, so this needs no hydration. */
export function CodeBlock({ code }: { code: string }) {
  return (
    <div data-code className="flex items-start gap-2 rounded-xl bg-background/70 py-1.5 pr-1.5 pl-4 ring-1 ring-white/10">
      <pre tabIndex={0} className="min-w-0 flex-1 self-center rounded-sm py-2 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap wrap-anywhere"><code>{code}</code></pre>
      <Button data-js data-copy variant="secondary" className="h-11 min-w-19 px-3 sm:h-9"><span aria-live="polite">Copy</span></Button>
    </div>
  );
}
