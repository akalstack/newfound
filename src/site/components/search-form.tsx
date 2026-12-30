import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function SearchForm({ className }: { className?: string }) {
  return (
    <form action="/browse/" role="search" className={cn('flex', className)}>
      <Input type="search" name="q" required aria-label="Search new tools" placeholder="What do you need?" autoComplete="off" enterKeyHint="search" className="rounded-r-none border-r-0" />
      <Button type="submit" className="h-13 rounded-l-none px-5 sm:text-lg">Search</Button>
    </form>
  );
}
