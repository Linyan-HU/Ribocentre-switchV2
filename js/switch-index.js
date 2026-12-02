(() => {
  const controls = Array.from(document.querySelectorAll('[data-sheet]'));
  const sheets = Array.from(document.querySelectorAll('.sheet'), panel => ({
    panel, table: window.jQuery(panel.querySelector('table')).DataTable({dom:'rtip'})
  }));
  const search = document.querySelector('#searchBox');
  let current = controls[0].dataset.sheet;
  function update() {
    const query = search.value.trim();
    for (const {panel, table} of sheets) {
      table.search(query).draw();
      const visible = query ? table.rows({search:'applied'}).count() > 0 : panel.id === current;
      panel.style.display = visible ? 'block' : 'none';
      if (visible) table.columns.adjust();
    }
    for (const button of controls) {
      const selected = !query && button.dataset.sheet === current;
      button.classList.toggle('clicked', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }
  controls.forEach(button => button.addEventListener('click', () => {
    current = button.dataset.sheet;
    search.value = '';
    update();
  }));
  search.addEventListener('input', update);
  update();
  const file = document.querySelector('#downloadOptions');
  const download = document.querySelector('#download-table');
  if (file && download) {
    download.disabled = !file.value;
    file.addEventListener('change', () => { download.disabled = !file.value; });
    download.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = file.value;
      link.download = file.value.split('/').pop();
      link.click();
    });
  }
})();
