import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { Browse, type BrowseProps } from '@/components/browse';

/** Brings the HTML made by components/island.tsx to life. This is the only page that loads React. */
const root = document.getElementById('browse')!;
hydrateRoot(root, createElement(Browse, JSON.parse(root.dataset.props!) as BrowseProps));
