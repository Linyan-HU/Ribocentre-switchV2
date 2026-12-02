(() => {
  const panel = document.querySelector('#statistics');
  if (!panel) return;

  const table = panel.querySelector('table');
  const records = Array.from(table.tBodies[0].rows, row => ({
    row,
    year: row.cells[1].textContent.trim(),
    category: row.cells[2].textContent.trim(),
    rfam: row.dataset.rfam.split(/\s+/).filter(Boolean),
    page: row.cells[0].querySelector('a').href
  }));

  const numericYears = records
    .map(r => Number(r.year))
    .filter(y => Number.isInteger(y) && y > 0);
  const minYear = Math.min(...numericYears);
  const maxYear = Math.max(...numericYears);
  const timelineYears = [];
  for (let y = minYear; y <= maxYear; y++) timelineYears.push(String(y));

  const unlistedTotal = records.filter(r => r.year === 'Unlisted').length;

  // Sort categories by total count descending, keeping "Others" at the bottom.
  const categoryTotals = new Map();
  records.forEach(r => categoryTotals.set(r.category, (categoryTotals.get(r.category) || 0) + 1));
  const categories = Array.from(categoryTotals.keys()).sort((a, b) => {
    if (a.toLowerCase() === 'others') return 1;
    if (b.toLowerCase() === 'others') return -1;
    return categoryTotals.get(b) - categoryTotals.get(a) || a.localeCompare(b);
  });

  const yearTotals = new Map();
  timelineYears.forEach(y => yearTotals.set(y, 0));
  records.forEach(r => {
    if (yearTotals.has(r.year)) yearTotals.set(r.year, yearTotals.get(r.year) + 1);
  });
  const rawPeak = Math.max(1, ...yearTotals.values());

  // Compute clean publication-style Y-axis ceiling and ticks.
  function computeScale(peak) {
    const steps = [1, 2, 3, 5, 10, 20, 25, 50];
    const step = steps.find(s => Math.ceil(peak / s) <= 4) || Math.ceil(peak / 4);
    const max = Math.max(step, Math.ceil(peak / step) * step);
    const ticks = [];
    for (let v = 0; v <= max; v += step) ticks.push(v);
    return { max, ticks };
  }
  const yScale = computeScale(rawPeak);

  const selected = { year: new Set(), category: new Set() };
  const matches = (record, key) => !selected[key].size || selected[key].has(record[key]);

  const summaryEl = panel.querySelector('.rc-stats-summary');
  const resetBtn = panel.querySelector('[data-action="reset"]');
  const exportBtn = panel.querySelector('[data-action="export"]');
  const recordsCountEl = panel.querySelector('.rc-records-count');
  const readoutEl = panel.querySelector('.rc-plot-readout');
  const catReadoutEl = panel.querySelector('.rc-cat-readout');
  const unlistedBtn = panel.querySelector('[data-year-unlisted]');
  const yAxisEl = panel.querySelector('.rc-year-yaxis');
  const gridEl = panel.querySelector('.rc-year-grid');
  const barsContainer = panel.querySelector('.rc-year-bars');
  const pieSvg = panel.querySelector('.rc-pie-svg');
  const catListEl = panel.querySelector('.rc-cat-list');

  const svgNS = 'http://www.w3.org/2000/svg';
  const PIE_CX = 100;
  const PIE_CY = 100;
  const PIE_R = 84;
  const PIE_POP = 5;

  let visible = records;
  const defaultRangeLabel = minYear + '–' + maxYear;
  const defaultCatReadout = 'Entries (share)';

  const plural = (n, one, many) => n === 1 ? one : many;

  function setReadout(text, active) {
    readoutEl.textContent = text;
    readoutEl.classList.toggle('is-active', Boolean(active));
  }
  setReadout(defaultRangeLabel, false);

  function setCatReadout(text, active) {
    catReadoutEl.textContent = text;
    catReadoutEl.classList.toggle('is-active', Boolean(active));
  }

  function toggle(key, value) {
    const set = selected[key];
    if (set.has(value)) set.delete(value);
    else set.add(value);
    render();
  }

  // Build Y-axis ticks & horizontal reference lines
  yScale.ticks.forEach(tick => {
    const frac = tick / yScale.max;
    const label = document.createElement('span');
    label.className = 'rc-year-ytick';
    label.style.setProperty('--y', frac);
    label.textContent = tick;
    yAxisEl.append(label);

    const line = document.createElement('span');
    line.className = 'rc-year-gridline' + (tick === 0 ? ' is-base' : '');
    line.style.setProperty('--y', frac);
    gridEl.append(line);
  });

  // Build continuous timeline bars
  barsContainer.style.setProperty('--year-count', timelineYears.length);
  const yearCols = timelineYears.map(year => {
    const total = yearTotals.get(year) || 0;
    const interactive = total > 0;
    const col = document.createElement(interactive ? 'button' : 'div');
    col.className = 'rc-year-col' + (interactive ? ' is-interactive' : ' is-empty');
    if (interactive) {
      col.type = 'button';
      col.addEventListener('click', () => toggle('year', year));
    }

    const slot = document.createElement('span');
    slot.className = 'rc-year-slot';

    let ghost = null;
    let fill = null;
    let val = null;

    if (interactive) {
      ghost = document.createElement('span');
      ghost.className = 'rc-year-ghost';
      ghost.style.setProperty('--total-frac', total / yScale.max);

      fill = document.createElement('span');
      fill.className = 'rc-year-fill';

      val = document.createElement('span');
      val.className = 'rc-year-val';

      slot.append(ghost, fill, val);
    }

    const axis = document.createElement('span');
    axis.className = 'rc-year-axis';
    const yearNum = Number(year);
    const isMajorTick = yearNum % 5 === 0;
    if (isMajorTick) {
      const tick = document.createElement('span');
      tick.className = 'rc-year-tick is-major';
      const label = document.createElement('span');
      label.className = 'rc-year-axis-label';
      label.textContent = year;
      axis.append(tick, label);
    } else if (yearNum === minYear || yearNum === maxYear) {
      const tick = document.createElement('span');
      tick.className = 'rc-year-tick';
      axis.append(tick);
    }

    col.append(slot, axis);
    barsContainer.append(col);

    const item = { year, total, interactive, col, fill, val, currentCount: total };
    if (interactive) {
      const showHover = () => {
        const suffix = selected.category.size
          ? ' (' + item.currentCount + ' of ' + item.total + ')'
          : ': ' + item.currentCount + ' ' + plural(item.currentCount, 'entry', 'entries');
        setReadout(year + suffix, true);
      };
      const clearHover = () => setReadout(defaultRangeLabel, false);
      col.addEventListener('mouseenter', showHover);
      col.addEventListener('focus', showHover);
      col.addEventListener('mouseleave', clearHover);
      col.addEventListener('blur', clearHover);
    }
    return item;
  });

  if (unlistedTotal > 0) {
    unlistedBtn.hidden = false;
    unlistedBtn.addEventListener('click', () => toggle('year', 'Unlisted'));
  }

  // Helper to build SVG pie wedge path from startAngle to endAngle (radians, -PI/2 at 12 o'clock)
  function wedgePath(startAngle, endAngle) {
    const x1 = PIE_CX + PIE_R * Math.cos(startAngle);
    const y1 = PIE_CY + PIE_R * Math.sin(startAngle);
    const x2 = PIE_CX + PIE_R * Math.cos(endAngle);
    const y2 = PIE_CY + PIE_R * Math.sin(endAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    return [
      'M', PIE_CX, PIE_CY,
      'L', x1.toFixed(2), y1.toFixed(2),
      'A', PIE_R, PIE_R, 0, largeArc, 1, x2.toFixed(2), y2.toFixed(2),
      'Z'
    ].join(' ');
  }

  // Empty circle fallback when 0 entries match
  const emptyCircle = document.createElementNS(svgNS, 'circle');
  emptyCircle.setAttribute('cx', PIE_CX);
  emptyCircle.setAttribute('cy', PIE_CY);
  emptyCircle.setAttribute('r', PIE_R);
  emptyCircle.setAttribute('class', 'rc-pie-empty');
  emptyCircle.style.display = 'none';
  pieSvg.append(emptyCircle);

  // Build pie slices + synchronized legend rows
  const catItems = categories.map((category, index) => {
    const colorVar = category.toLowerCase() === 'others'
      ? 'var(--pie-8)'
      : 'var(--pie-' + Math.min(index, 7) + ')';

    const slice = document.createElementNS(svgNS, 'path');
    slice.setAttribute('class', 'rc-pie-slice');
    slice.style.setProperty('--slice', colorVar);
    slice.addEventListener('click', () => toggle('category', category));
    pieSvg.append(slice);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rc-cat-row';
    btn.style.setProperty('--slice', colorVar);
    btn.addEventListener('click', () => toggle('category', category));

    const swatch = document.createElement('span');
    swatch.className = 'rc-cat-swatch';
    swatch.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.className = 'rc-cat-name';
    name.textContent = category;

    const val = document.createElement('span');
    val.className = 'rc-cat-val';
    const countEl = document.createElement('strong');
    const pctEl = document.createElement('span');
    pctEl.className = 'rc-cat-pct';
    val.append(countEl, pctEl);

    btn.append(swatch, name, val);
    catListEl.append(btn);

    const item = { category, slice, btn, countEl, pctEl, currentCount: 0, currentShare: 0 };

    const setHover = on => {
      slice.classList.toggle('is-hovered', on);
      btn.classList.toggle('is-hovered', on);
      if (on) {
        setCatReadout(category + ': ' + item.currentCount + ' (' + item.currentShare + '%)', true);
      } else {
        setCatReadout(defaultCatReadout, false);
      }
    };

    slice.addEventListener('mouseenter', () => setHover(true));
    slice.addEventListener('mouseleave', () => setHover(false));
    btn.addEventListener('mouseenter', () => setHover(true));
    btn.addEventListener('focus', () => setHover(true));
    btn.addEventListener('mouseleave', () => setHover(false));
    btn.addEventListener('blur', () => setHover(false));

    return item;
  });

  function buildSummary(totals, isFiltered) {
    summaryEl.textContent = '';
    const appendStrong = value => {
      const strong = document.createElement('strong');
      strong.textContent = value;
      summaryEl.append(strong);
    };

    if (!isFiltered) {
      summaryEl.append('Currently covers ');
      appendStrong(totals.entries);
      summaryEl.append(' catalogue ' + plural(totals.entries, 'entry', 'entries') + ' across ');
      appendStrong(totals.groups);
      summaryEl.append(' ligand ' + plural(totals.groups, 'category', 'categories') + ', linked to ');
      appendStrong(totals.rfam);
      summaryEl.append(' Rfam ' + plural(totals.rfam, 'accession', 'accessions') + ' and ');
      appendStrong(totals.pages);
      summaryEl.append(' detail ' + plural(totals.pages, 'page', 'pages') + '.');
      return;
    }

    if (totals.entries === 0) {
      summaryEl.append('No matching entries for the current selection (');
      appendStrong('0');
      summaryEl.append(' of ' + records.length + ').');
      return;
    }

    summaryEl.append('Showing ');
    appendStrong(totals.entries);
    summaryEl.append(' of ' + records.length + ' entries across ');
    appendStrong(totals.groups);
    summaryEl.append(' ligand ' + plural(totals.groups, 'category', 'categories') + ', linked to ');
    appendStrong(totals.rfam);
    summaryEl.append(' Rfam ' + plural(totals.rfam, 'accession', 'accessions') + ' and ');
    appendStrong(totals.pages);
    summaryEl.append(' detail ' + plural(totals.pages, 'page', 'pages') + '.');
  }

  function render() {
    const isFiltered = selected.year.size > 0 || selected.category.size > 0;
    visible = records.filter(r => matches(r, 'year') && matches(r, 'category'));
    const visibleRows = new Set(visible.map(r => r.row));
    records.forEach(r => { r.row.hidden = !visibleRows.has(r.row); });

    const totals = {
      entries: visible.length,
      groups: new Set(visible.map(r => r.category)).size,
      rfam: new Set(visible.flatMap(r => r.rfam)).size,
      pages: new Set(visible.map(r => r.page)).size
    };
    buildSummary(totals, isFiltered);

    // Update timeline bars (cross-filtered by selected categories)
    barsContainer.classList.toggle('has-selection', selected.year.size > 0);
    yearCols.forEach(item => {
      if (!item.interactive) return;
      const count = records.filter(r => r.year === item.year && matches(r, 'category')).length;
      item.currentCount = count;
      const isSelected = selected.year.has(item.year);
      item.col.classList.toggle('is-selected', isSelected);
      item.col.setAttribute('aria-pressed', String(isSelected));
      item.col.setAttribute('aria-label', item.year + ': ' + count + ' ' + plural(count, 'entry', 'entries'));
      const frac = count / yScale.max;
      item.fill.style.setProperty('--frac', frac);
      item.val.style.setProperty('--val-frac', Math.max(frac, item.total / yScale.max));
      item.val.textContent = count;
    });

    if (unlistedTotal > 0) {
      const unlistedCount = records.filter(r => r.year === 'Unlisted' && matches(r, 'category')).length;
      unlistedBtn.textContent = 'Unlisted: ' + unlistedCount;
      unlistedBtn.setAttribute('aria-pressed', String(selected.year.has('Unlisted')));
    }

    // Update pie chart + legend (cross-filtered by selected years)
    const byYear = records.filter(r => matches(r, 'year'));
    const totalByYear = byYear.length;
    const hasCatSelection = selected.category.size > 0;
    pieSvg.classList.toggle('has-selection', hasCatSelection);
    catListEl.classList.toggle('has-selection', hasCatSelection);
    emptyCircle.style.display = totalByYear ? 'none' : '';

    let angle = -Math.PI / 2;
    catItems.forEach(item => {
      const count = byYear.filter(r => r.category === item.category).length;
      const share = totalByYear ? Math.round((100 * count) / totalByYear) : 0;
      const isSelected = selected.category.has(item.category);
      item.currentCount = count;
      item.currentShare = share;

      item.btn.setAttribute('aria-pressed', String(isSelected));
      item.btn.setAttribute('aria-label', item.category + ': ' + count + ' ' + plural(count, 'entry', 'entries') + ' (' + share + '%)');
      item.countEl.textContent = count;
      item.pctEl.textContent = share + '%';

      item.slice.classList.toggle('is-selected', isSelected);
      if (count === 0 || totalByYear === 0) {
        item.slice.style.display = 'none';
        return;
      }
      item.slice.style.display = '';
      const fraction = count / totalByYear;
      if (fraction >= 0.9999) {
        // Full 360° circle drawn via two 180° arcs
        item.slice.setAttribute(
          'd',
          'M ' + PIE_CX + ' ' + (PIE_CY - PIE_R) +
          ' A ' + PIE_R + ' ' + PIE_R + ' 0 1 1 ' + PIE_CX + ' ' + (PIE_CY + PIE_R) +
          ' A ' + PIE_R + ' ' + PIE_R + ' 0 1 1 ' + PIE_CX + ' ' + (PIE_CY - PIE_R) + ' Z'
        );
        item.slice.style.setProperty('--dx', '0px');
        item.slice.style.setProperty('--dy', '0px');
      } else {
        const sweep = fraction * Math.PI * 2;
        const midAngle = angle + sweep / 2;
        item.slice.setAttribute('d', wedgePath(angle, angle + sweep));
        item.slice.style.setProperty('--dx', (Math.cos(midAngle) * PIE_POP).toFixed(2) + 'px');
        item.slice.style.setProperty('--dy', (Math.sin(midAngle) * PIE_POP).toFixed(2) + 'px');
        angle += sweep;
      }
    });

    recordsCountEl.textContent = isFiltered
      ? '(' + visible.length + ' of ' + records.length + ')'
      : '(' + records.length + ')';
    resetBtn.hidden = !isFiltered;
    exportBtn.disabled = !visible.length;
  }

  resetBtn.addEventListener('click', () => {
    selected.year.clear();
    selected.category.clear();
    setReadout(defaultRangeLabel, false);
    setCatReadout(defaultCatReadout, false);
    render();
  });

  exportBtn.addEventListener('click', () => {
    const rows = [table.tHead.rows[0], ...visible.map(r => r.row)];
    const csv = rows
      .map(row => Array.from(row.cells, c => '"' + c.textContent.trim().replace(/"/g, '""') + '"').join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'riboswitch-catalogue.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  render();
  panel.querySelector('.rc-stats-interactive').hidden = false;
})();
