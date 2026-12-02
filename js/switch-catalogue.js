(() => {
  const table = document.querySelector('#switch-catalogue');
  const controls = document.querySelector('#catalogue-tools');
  const input = controls.querySelector('input');
  const category = controls.querySelector('select');
  const groups = Array.from(table.tBodies, body => ({
    body, rows: Array.from(body.rows).slice(1)
  }));
  function filter() {
    const query = input.value.trim().toLowerCase();
    let total = 0;
    groups.forEach(({body, rows}) => {
      let count = 0;
      rows.forEach(row => {
        row.hidden = (category.value && category.value !== body.dataset.category) ||
          !row.textContent.toLowerCase().includes(query);
        if (!row.hidden) count++;
      });
      body.hidden = !count;
      total += count;
    });
    controls.querySelector('output').textContent = total + (total === 1 ? ' entry' : ' entries');
  }
  controls.hidden = false;
  controls.addEventListener('submit', event => event.preventDefault());
  input.addEventListener('input', filter);
  category.addEventListener('change', filter);
  filter();
  const headings = Array.from(table.tHead.rows[0].cells);
  headings.forEach((heading, index) => heading.querySelector('button').addEventListener('click', () => {
    const ascending = heading.getAttribute('aria-sort') !== 'ascending';
    headings.forEach(th => th.removeAttribute('aria-sort'));
    heading.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
    for (const {body, rows} of groups) {
      rows.sort((a,b) => a.cells[index].textContent.trim().localeCompare(b.cells[index].textContent.trim(), 'en', {numeric:true}) * (ascending ? 1 : -1));
      body.append(...rows);
    }
  }));
  const file = document.querySelector('#downloadOptions');
  const download = document.querySelector('#download-table');
  file.addEventListener('change', () => { download.disabled = !file.value; });
  download.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = file.value;
    link.download = file.value.split('/').pop();
    link.click();
  });
})();
