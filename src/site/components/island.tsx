import type { FunctionComponent } from 'react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

/**
 * A part of a page that a script in client/ hydrates. Astro's own islands add inline scripts, which the content
 * security policy does not allow, so this renders the same HTML and the page loads the script as a file.
 * Props travel in an attribute, so keep them small.
 */
export function Island<P extends object>({ id, component, props }: { id: string; component: FunctionComponent<P>; props: P }) {
  return <div id={id} data-props={JSON.stringify(props)} dangerouslySetInnerHTML={{ __html: renderToString(createElement(component, props)) }} />;
}
