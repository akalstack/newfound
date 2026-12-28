import project from '../../newfound.config.json';
import categoriesJson from '../../config/categories.json';
import ecosystemsJson from '../../config/ecosystems.json';
import synonymsJson from '../../config/synonyms.json';

export const PROJECT = project;
export const REPO_URL = `https://github.com/${project.repo}`;
export const RAW_DATA_URL = `https://raw.githubusercontent.com/${project.repo}/${project.dataBranch}`;

export interface Category { id: string; label: string; topics: Set<string>; patterns: RegExp[] }
export const CATEGORIES: Category[] = categoriesJson.categories.map((c) => ({
  id: c.id,
  label: c.label,
  topics: new Set(c.topics),
  patterns: c.patterns.map((p) => new RegExp(p, 'i')),
}));
export const CATEGORY_IDS: string[] = [...CATEGORIES.map((c) => c.id), 'other'];
export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? 'Other';

interface Ecosystem { github: string[]; topics: string[]; words: string[] }
export const ECOSYSTEMS = Object.entries(ecosystemsJson.ecosystems as Record<string, Ecosystem>);
export const SYNONYM_GROUPS: string[][] = synonymsJson.groups;
