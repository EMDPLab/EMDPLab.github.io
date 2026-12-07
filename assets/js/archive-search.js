(() => {
  const form = document.querySelector('[data-archive-search]');
  if (!form) return;

  const input = form.querySelector('input');
  const status = form.querySelector('[data-search-status]');
  const archive = document.getElementById(input.getAttribute('aria-controls'));
  const groups = [...archive.querySelectorAll('.pub-year-group')].map((element) => ({
    element,
    count: element.querySelector('[data-year-count]')
  }));
  const rows = [...archive.querySelectorAll('tr, .publication-item')].map((element) => ({
    element,
    group: element.closest('.pub-year-group'),
    text: element.textContent.toLowerCase().replace(/\s+/g, ' ')
  }));
  let openBeforeSearch;

  function filter() {
    const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const active = terms.length > 0;
    const counts = new Map(groups.map(({ element }) => [element, 0]));
    let matches = 0;

    if (active && !openBeforeSearch) {
      openBeforeSearch = new Set(groups.filter(({ element }) => element.open).map(({ element }) => element));
    }

    for (const row of rows) {
      const match = terms.every((term) => row.text.includes(term));
      row.element.hidden = !match;
      if (!match) continue;
      matches += 1;
      if (row.group) counts.set(row.group, counts.get(row.group) + 1);
    }

    for (const { element, count } of groups) {
      const visible = counts.get(element);
      element.hidden = visible === 0;
      count.textContent = visible;
      if (active) element.open = visible > 0;
      else if (openBeforeSearch) element.open = openBeforeSearch.has(element);
    }
    if (!active) openBeforeSearch = undefined;

    const label = groups.length ? 'record' : 'instrument';
    status.textContent = matches === 0 ? 'No matches' : matches + ' ' + label + (matches === 1 ? '' : 's');
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  input.addEventListener('input', filter);
  filter();
  form.hidden = false;
})();
