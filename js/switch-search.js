(() => {
  const input = document.querySelector('#site-query');
  const list = document.querySelector('.rs-results');
  const status = document.querySelector('#search-status');
  const allPages = document.querySelector('#web-search');
  const query = new URLSearchParams(location.search).get('q') || '';
  input.value = query;
  function filter() {
    const text = input.value.trim();
    const terms = text.toLowerCase().split(/\s+/);
    let total = 0;
    for (const item of list.children) {
      const value = item.dataset.terms.toLowerCase();
      item.hidden = !text || !terms.every(term => value.includes(term));
      if (!item.hidden) total++;
    }
    list.hidden = !total;
    status.textContent = text ? (total ? total + (total === 1 ? ' result' : ' results') : 'No matching entries or sections.') : '';
    const url = new URL(allPages.href);
    url.searchParams.set('q', text);
    allPages.href = url;
  }
  input.addEventListener('input', filter);
  filter();
})();
