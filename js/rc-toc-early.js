/* Mounts the collapsible sidebar TOC and header active state as soon as the anchor list is parsed,
   so slow third-party molecular viewer scripts (e.g. pdbe-molstar from EBI) never block the directory. */
(() => {
  const normalizePath = path => path.replace(/\/$/, '') || '/';
  const current = normalizePath(location.pathname);

  // Immediately highlight current section in primary nav (already parsed above <main>)
  document.querySelectorAll('.rc-route-nav a').forEach(link => {
    try {
      const target = normalizePath(new URL(link.href).pathname);
      const match = target === current ||
        ((target.endsWith('/ribozyme') || target.endsWith('/riboswitches')) && current.includes('/docs/'));
      if (match) {
        link.setAttribute('aria-current', 'page');
        const group = link.closest('.rc-nav-group');
        const trigger = group && group.querySelector('.rc-nav-trigger');
        if (trigger) trigger.dataset.active = 'true';
      }
    } catch {}
  });

  const findTocSource = (contentRow, allowLastChild) => {
    const legacyHeading = contentRow.querySelector('#click-into-different-sections');
    if (legacyHeading && legacyHeading.nextElementSibling && legacyHeading.nextElementSibling.tagName === 'UL') {
      const ul = legacyHeading.nextElementSibling;
      if (allowLastChild || ul.nextElementSibling) {
        const listAnchors = ul.querySelectorAll('a[href^="#"]');
        if (listAnchors.length >= 2) {
          return { sourceHeading: legacyHeading, sourceList: ul };
        }
      }
    }

    const btnBoxes = contentRow.querySelectorAll('.button-container');
    for (const box of btnBoxes) {
      if (!allowLastChild && !box.nextElementSibling) continue;
      const anchors = box.querySelectorAll('a[href^="#"]');
      if (anchors.length >= 2 && !box.querySelector('button')) {
        const prev = box.previousElementSibling;
        const sourceHeading = prev && /click (the buttons|into different)/i.test(prev.textContent) ? prev : null;
        return { sourceHeading, sourceList: box };
      }
    }
    return null;
  };

  const resolveTarget = rawId => {
    const el = document.getElementById(rawId) ||
      document.querySelector('[name="' + CSS.escape(rawId) + '"]');
    if (el) el.classList.add('rc-toc-target');
    return el;
  };

  const mountToc = (contentRow, sourceHeading, sourceList) => {
    if (contentRow.dataset.tocMounted === 'true') return;
    contentRow.dataset.tocMounted = 'true';

    const anchors = [...sourceList.querySelectorAll('a[href^="#"]')];
    const toc = document.createElement('aside');
    toc.className = 'rc-doc-toc';
    toc.setAttribute('aria-label', 'On this page');

    const head = document.createElement('div');
    head.className = 'rc-toc-head';

    const title = document.createElement('p');
    title.className = 'rc-toc-title';
    title.textContent = 'On this page';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'rc-toc-toggle';

    const iconCollapse = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="M5.5 2.5v11"/><path d="M11 6l-2 2 2 2"/></svg>';
    const iconExpand = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="M5.5 2.5v11"/><path d="M9 6l2 2-2 2"/></svg>';

    const setCollapsed = collapsed => {
      contentRow.dataset.toc = collapsed ? 'collapsed' : 'open';
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      toggleBtn.setAttribute('aria-label', collapsed ? 'Expand section directory' : 'Collapse section directory');
      toggleBtn.title = collapsed ? 'Expand directory' : 'Collapse directory';
      toggleBtn.innerHTML = collapsed ? iconExpand : iconCollapse;
    };

    toggleBtn.addEventListener('click', () => {
      const next = contentRow.dataset.toc !== 'collapsed';
      setCollapsed(next);
      try { sessionStorage.setItem('rc-toc-collapsed', String(next)); } catch {}
    });

    head.append(title, toggleBtn);

    const nav = document.createElement('nav');
    nav.className = 'rc-toc-list';

    const items = [];
    const setActive = activeLink => {
      items.forEach(({ link }) => {
        if (link === activeLink) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };

    anchors.forEach(orig => {
      const href = orig.getAttribute('href');
      const rawId = decodeURIComponent(href.slice(1));
      resolveTarget(rawId);

      const link = document.createElement('a');
      link.className = 'rc-toc-link';
      link.href = href;
      link.textContent = orig.textContent
        .trim()
        .replace(/&/g, ' & ')
        .replace(/\s+/g, ' ');

      link.addEventListener('click', event => {
        const target = resolveTarget(rawId);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', href);
        setActive(link);
        link.blur();
      });

      nav.append(link);
      items.push({ link, rawId });
    });

    const topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'rc-toc-top';
    topBtn.textContent = '↑ Back to top';
    topBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    toc.append(head, nav, topBtn);

    sourceList.hidden = true;
    if (sourceHeading) sourceHeading.hidden = true;

    contentRow.classList.add('rc-has-toc');
    contentRow.prepend(toc);

    let savedCollapsed = null;
    try { savedCollapsed = sessionStorage.getItem('rc-toc-collapsed'); } catch {}
    setCollapsed(savedCollapsed !== null ? savedCollapsed === 'true' : window.innerWidth <= 1080);

    let ticking = false;
    const updateActive = () => {
      ticking = false;
      const valid = items
        .map(it => ({ link: it.link, target: resolveTarget(it.rawId) }))
        .filter(it => it.target);
      if (!valid.length) return;
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      if (nearBottom) {
        setActive(valid[valid.length - 1].link);
        return;
      }
      let activeItem = valid[0];
      for (const item of valid) {
        if (item.target.getBoundingClientRect().top <= 120) {
          activeItem = item;
        }
      }
      setActive(activeItem.link);
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateActive);
      }
    }, { passive: true });
    document.addEventListener('DOMContentLoaded', updateActive, { once: true });
    updateActive();
  };

  let observer = null;
  const tryMount = allowLastChild => {
    const contentRow = document.querySelector('.rc-main .rc-content-row');
    if (!contentRow) return false;
    if (contentRow.dataset.tocMounted === 'true') {
      if (observer) observer.disconnect();
      return true;
    }
    const found = findTocSource(contentRow, allowLastChild);
    if (found) {
      mountToc(contentRow, found.sourceHeading, found.sourceList);
      if (observer) observer.disconnect();
      return true;
    }
    return false;
  };

  if (!tryMount(document.readyState !== 'loading')) {
    if (typeof MutationObserver === 'function') {
      observer = new MutationObserver(() => {
        tryMount(false);
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    document.addEventListener('DOMContentLoaded', () => {
      tryMount(true);
      if (observer) observer.disconnect();
    }, { once: true });
  }
})();
