export type WindowId = 'day' | 'week' | 'month';
export const WINDOW_DAYS: Record<WindowId, number> = { day: 1, week: 7, month: 30 };

/** How a growth number was obtained. Only `average` is an estimate. */
export type GrowthBasis = 'since-creation' | 'snapshots' | 'star-history' | 'average';

export interface Growth {
  stars: number;
  basis: GrowthBasis;
  /** Period the number covers, ISO timestamps or dates. */
  from: string;
  to: string;
}

export interface Quote {
  /** What was detected, in our words. */
  label: string;
  /** The project's own sentence, untrusted. */
  quote: string;
}

export interface Score {
  total: number;
  growth: number;
  share: number;
  health: number;
  adjustments: string[];
}

export interface StartInfo {
  readme: string | null;
  docs: string | null;
  install: string | null;
  llmsTxt: string | null;
  skill: string | null;
}

export type IconSource = 'override' | 'readme' | 'repo' | 'homepage' | 'avatar' | 'generated';

export interface Icon {
  source: IconSource;
  /** Our own copy, relative to the data folder. Null means no image: draw a letter instead. */
  path: string | null;
  /** Variant for dark backgrounds, when the README offers one. */
  dark?: string;
  /** Set when a see-through icon is nearly all light or all dark, so it needs a plate behind it. */
  tone?: 'light' | 'dark' | undefined;
  /** Where the image came from. */
  from: string | null;
  key: string;
  checkedAt: string;
}

/** Everything the rules can work out from text alone. */
export interface Analysis {
  categories: string[];
  ecosystems: string[];
  maturity: Quote[];
  claimsFast: string | null;
  alternativeTo: string[];
}

export interface Tool extends Analysis {
  id: number;
  nodeId: string;
  repo: string;
  description: string;
  homepage: string | null;
  createdAt: string;
  firstSeenAt: string;
  updatedAt: string;
  enrichedAt: string | null;
  pushedAt: string;
  stars: number;
  forks: number;
  openIssues: number;
  licence: string | null;
  language: string | null;
  topics: string[];
  watched: boolean;
  intro: string;
  releases: number | null;
  latestRelease: { tag: string; at: string } | null;
  commits30d: number | null;
  /** Distinct authors in the latest 50 commits of the last 30 days. */
  authors30d: number | null;
  start: StartInfo | null;
  icon: Icon | null;
  history: { fetchedAt: string; start: string; days: number[] } | null;
  growth: Record<WindowId, Growth>;
  score: Record<WindowId, Score>;
  notes: string[];
}

export interface Dataset {
  schema: 1;
  generatedAt: string;
  tools: Tool[];
}
