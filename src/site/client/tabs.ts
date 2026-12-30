/**
 * Switches the setup tabs. The HTML is the shadcn Tabs component rendered at build time; loading React for four tabs
 * would add about 90 KB to the home page.
 */
for (const root of document.querySelectorAll<HTMLElement>('[data-slot=tabs]')) {
  const tabs = [...root.querySelectorAll<HTMLElement>('[data-slot=tabs-trigger]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-slot=tabs-content]')];
  const select = (index: number, focus = false) => {
    tabs.forEach((tab, i) => {
      const on = i === index;
      const panel = panels[i]!;
      tab.toggleAttribute('data-active', on);
      tab.setAttribute('aria-selected', String(on));
      tab.setAttribute('aria-controls', (panel.id ||= `${tab.id}-panel`));
      tab.tabIndex = on ? 0 : -1;
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = on ? 0 : -1;
      panel.hidden = !on;
      panel.inert = !on;
    });
    if (focus) tabs[index]!.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select((to + tabs.length) % tabs.length, true);
    });
  });
  select(0);
}
