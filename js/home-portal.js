(() => {
  // 1. Live instant search in the homepage hero powered by the catalogue records table
  const form = document.querySelector('.rc-hero-search');
  const input = document.querySelector('#rc-hero-query');
  const suggest = document.querySelector('#rc-hero-suggest');
  const table = document.querySelector('#statistics table');

  if (form && input && suggest && table) {
    const entries = Array.from(table.tBodies[0].rows, row => ({
      name: row.cells[0].textContent.trim(),
      href: row.cells[0].querySelector('a').getAttribute('href'),
      year: row.cells[1].textContent.trim(),
      category: row.cells[2].textContent.trim(),
      ligand: row.cells[3].textContent.trim(),
      rfam: row.cells[4].textContent.trim()
    }));

    const renderSuggestions = rawQuery => {
      const q = rawQuery.trim().toLowerCase();
      suggest.textContent = '';
      if (!q) {
        suggest.hidden = true;
        return;
      }
      const hits = entries.filter(e =>
        e.name.toLowerCase().includes(q) ||
        e.ligand.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.rfam.toLowerCase().includes(q) ||
        e.year.toLowerCase().includes(q)
      );

      if (!hits.length) {
        const footer = document.createElement('a');
        footer.className = 'rc-suggest-footer';
        footer.href = form.getAttribute('action') + '?q=' + encodeURIComponent(rawQuery.trim());
        footer.textContent = 'Search full site for “' + rawQuery.trim() + '” →';
        suggest.append(footer);
        suggest.hidden = false;
        return;
      }

      hits.slice(0, 6).forEach(entry => {
        const item = document.createElement('a');
        item.className = 'rc-suggest-item';
        item.setAttribute('role', 'option');
        item.href = entry.href;

        const main = document.createElement('span');
        main.className = 'rc-suggest-main';
        const strong = document.createElement('strong');
        strong.textContent = entry.name;
        const sub = document.createElement('span');
        sub.textContent = entry.ligand;
        main.append(strong, sub);

        const meta = document.createElement('span');
        meta.className = 'rc-suggest-meta';
        meta.textContent = (entry.rfam && entry.rfam !== '—' ? entry.rfam.split(',')[0] + ' · ' : '') + entry.category;

        item.append(main, meta);
        suggest.append(item);
      });

      if (hits.length > 6) {
        const more = document.createElement('a');
        more.className = 'rc-suggest-footer';
        more.href = form.getAttribute('action') + '?q=' + encodeURIComponent(rawQuery.trim());
        more.textContent = 'View all ' + hits.length + ' matching entries →';
        suggest.append(more);
      }
      suggest.hidden = false;
    };

    input.addEventListener('input', () => renderSuggestions(input.value));
    input.addEventListener('focus', () => {
      if (input.value.trim()) renderSuggestions(input.value);
    });

    document.addEventListener('click', event => {
      if (!form.contains(event.target)) suggest.hidden = true;
    });

    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        suggest.hidden = true;
        input.blur();
      }
    });

    document.querySelectorAll('.rc-hero-chip[data-example]').forEach(chip => {
      chip.addEventListener('click', () => {
        input.value = chip.dataset.example;
        input.focus();
        renderSuggestions(input.value);
      });
    });
  }

  // 2. Interactive Riboswitch Overview Atlas switcher
  const atlas = document.querySelector('[data-rc-atlas]');
  if (atlas) {
    const panels = Array.from(atlas.querySelectorAll('[data-atlas-panel]'));
    const items = Array.from(atlas.querySelectorAll('[data-atlas-item]'));
    const triggers = Array.from(atlas.querySelectorAll('[data-atlas-trigger]'));

    const activate = idx => {
      panels.forEach((panel, i) => {
        panel.hidden = i !== idx;
      });
      items.forEach((item, i) => {
        item.classList.toggle('is-active', i === idx);
      });
      triggers.forEach((btn, i) => {
        btn.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });
    };

    triggers.forEach((btn, idx) => {
      btn.addEventListener('click', () => activate(idx));
      btn.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault();
          const next = (idx + 1) % triggers.length;
          activate(next);
          triggers[next].focus();
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const prev = (idx - 1 + triggers.length) % triggers.length;
          activate(prev);
          triggers[prev].focus();
        }
      });
    });
  }

  // 3. One-click copy citation button
  const copyBtn = document.querySelector('[data-copy-citation]');
  if (copyBtn) {
    const citationText =
      'Bu F, Lin X, Liao W, Lu Z, He Y, Luo Y, Peng X, Li M, Huang Y, Chen X, Xiao B, Jiang J, Deng J, Huang J, Lin T, Miao Z, Huang L. ' +
      'Ribocentre-switch: a database of riboswitches. Nucleic Acids Research (2024). https://doi.org/10.1093/nar/gkad891';

    copyBtn.addEventListener('click', () => {
      const done = () => {
        const original = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = original; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(citationText).then(done).catch(() => {});
      }
    });
  }
})();
