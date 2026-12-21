'use strict';

// Shared column sizing for tables with a colgroup. Each view keeps its own widths.
window.XpaceTableColumns = {
  attach(table, key, { minimums, label, barLabel }) {
    const columns = [...table.querySelectorAll('colgroup col')];
    const headers = [...table.querySelectorAll('thead th')];
    const storageKey = `xpace.columns.v1.${key}`;
    let widths = headers.map((header, i) => Math.max(minimums[i], Math.round(header.getBoundingClientRect().width)));
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved) && saved.length === columns.length && saved.every((w) => Number.isFinite(w) && w > 0)) {
        widths = saved.map((w, i) => Math.max(minimums[i], Math.min(10000, w)));
      }
    } catch { /* Unavailable storage must not prevent resizing. */ }

    const apply = () => {
      columns.forEach((column, i) => { column.style.width = `${widths[i]}px`; });
      table.style.width = `${widths.reduce((sum, width) => sum + width, 0)}px`;
      headers.forEach((header, i) => {
        header.querySelector('.column-resize')?.setAttribute('aria-valuenow', String(widths[i]));
      });
    };
    const save = () => {
      try { localStorage.setItem(storageKey, JSON.stringify(widths)); } catch { /* Session-only sizing still works. */ }
    };

    headers.forEach((header, i) => {
      const handle = document.createElement('span');
      handle.className = 'column-resize';
      handle.tabIndex = 0;
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-label', label(header.textContent.trim() || barLabel));
      handle.setAttribute('aria-valuemin', String(minimums[i]));
      handle.setAttribute('aria-valuemax', '10000');
      handle.title = handle.getAttribute('aria-label');
      header.append(handle);

      handle.addEventListener('click', (event) => event.stopPropagation());
      handle.addEventListener('dblclick', (event) => event.stopPropagation());
      handle.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const step = event.shiftKey ? 50 : 10;
        widths[i] = event.key === 'Home' ? minimums[i]
          : Math.max(minimums[i], Math.min(10000, widths[i] + (event.key === 'ArrowRight' ? step : -step)));
        apply();
        save();
      });
      handle.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        // Capture actual layout widths before freezing the other columns.
        widths = headers.map((cell) => Math.round(cell.getBoundingClientRect().width));
        const startX = event.clientX;
        const startWidth = widths[i];
        const pointerId = event.pointerId;
        const listeners = new AbortController();
        document.body.classList.add('resizing-columns');
        handle.classList.add('dragging');
        handle.setPointerCapture(pointerId);
        const finish = () => {
          listeners.abort();
          document.body.classList.remove('resizing-columns');
          handle.classList.remove('dragging');
          if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
          save();
        };
        handle.addEventListener('pointermove', (move) => {
          if (move.pointerId !== pointerId) return;
          widths[i] = Math.max(minimums[i], Math.min(10000, Math.round(startWidth + move.clientX - startX)));
          apply();
        }, { signal: listeners.signal });
        handle.addEventListener('pointerup', finish, { signal: listeners.signal });
        handle.addEventListener('pointercancel', finish, { signal: listeners.signal });
        handle.addEventListener('lostpointercapture', finish, { signal: listeners.signal });
        window.addEventListener('blur', finish, { signal: listeners.signal });
      });
    });
    apply();
  },
};
