/** One listener for every copy button on the page, including those inside the setup tabs. */
document.addEventListener('click', async (event) => {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-copy]') : null;
  const code = button?.closest('[data-code]')?.querySelector('code');
  const label = button?.querySelector('span');
  if (!code || !label) return;
  try {
    await navigator.clipboard.writeText(code.textContent ?? '');
    label.textContent = 'Copied';
  } catch {
    getSelection()?.selectAllChildren(code);
    label.textContent = 'Selected';
  }
  setTimeout(() => (label.textContent = 'Copy'), 1600);
});
