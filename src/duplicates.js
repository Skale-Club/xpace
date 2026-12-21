'use strict';

// Duplicate search owns its snapshot and selection independently of Disk space.
addTexts({
  en: { ui: {
    duplicates: 'Duplicates', dupHeading: 'Same content. More space.',
    dupIntro: 'Find identical files, review each copy, and keep the ones you need.',
    dupFolder: 'Folder to search', dupBrowse: 'Browse…', dupScan: 'Find duplicates',
    dupHint: 'Includes subfolders. Names can differ: files are compared by their contents.',
    dupSafety: 'Empty files, links, protected files and offline cloud files are excluded. At least one copy in every group must be kept.',
    dupEmpty: 'Choose a folder to start', dupEmptyHint: 'Your files stay untouched until you select copies and confirm removal.',
    dupListing: 'Reading folders…', dupHashing: 'Comparing file contents…',
    dupProgress: '{files} files found · {checked} of {total} candidates sampled',
    dupCancel: 'Cancel search', dupCancelled: 'Search cancelled. No files were removed.',
    dupGroups: 'Duplicate groups', dupCopies: 'Extra copies', dupRecoverable: 'Potential space',
    dupSummary: '{files} files scanned · {seconds} s · {skipped} items skipped',
    dupLimited: 'Search stopped at 250,000 entries. These results are partial; choose a smaller folder to search everything.',
    dupNone: 'No duplicates found', dupNoneHint: 'No identical nonempty files were found among the readable files in this search.',
    dupAuto: 'Select extra copies', dupClear: 'Clear selection',
    dupAutoHint: 'Keeps the first path in each group. Review the selection before removing anything. Up to 5,000 copies per operation.',
    dupGroup: '{n} copies · {size} each', dupWaste: '{size} in extra copies',
    dupKeep: 'Keep', dupSelected: 'Remove', dupSelect: 'Select {path} for removal',
    dupKeeper: 'Keep at least one copy in this group', dupReveal: 'Show in Explorer',
    dupSelectedTotal: '{n} copies selected · {size}', dupRecycle: 'Move to Recycle Bin',
    dupConfirm: 'Move {n} selected copies ({size}) to the Recycle Bin?\n\nAt least one verified copy per group will be kept. Changed or unavailable files will be skipped. If the Bin cannot accept a file, Windows may ask to delete it permanently.\n\n',
    dupWorking: 'Checking and removing selected copies…', dupResult: '{n} copies removed · {size}',
    dupFailures: '{n} copies could not be removed', dupPrev: 'Previous', dupNext: 'Next',
    dupPage: 'Page {page} of {total}', dupFilter: 'Filter by file name or path',
    dupNoMatch: 'No groups match this filter.', dupPathRequired: 'Choose a folder or enter its full path.',
    dupError_busy: 'An operation is already running.', dupError_invalidPath: 'Enter a full local folder path, such as C:\\Users\\…\\Downloads.',
    dupError_invalidSelection: 'Select between 1 and 5,000 extra copies.', dupError_keepOne: 'Keep at least one copy in each group.',
    dupError_expiredSelection: 'This search is no longer current. Search again.', dupError_noScan: 'Search for duplicates first.',
    dupError_selectionChanged: 'This file changed since the search. Search again.', dupError_keeperChanged: 'No unchanged copy is available to keep. Search again.',
    dupError_protectedPath: 'This path is protected.', dupError_hardLink: 'Hard-linked files are protected.',
    dupError_reparsePoint: 'Links and offline cloud files are excluded.', dupError_aborted: 'Windows cancelled or could not complete the removal.',
  } },
  pt: { ui: {
    duplicates: 'Duplicados', dupHeading: 'Mesmo conteúdo. Mais espaço.',
    dupIntro: 'Encontre arquivos idênticos, revise cada cópia e mantenha as que precisa.',
    dupFolder: 'Pasta para pesquisar', dupBrowse: 'Procurar…', dupScan: 'Encontrar duplicados',
    dupHint: 'Inclui subpastas. Os nomes podem ser diferentes: a comparação usa o conteúdo dos arquivos.',
    dupSafety: 'Arquivos vazios, links, arquivos protegidos e arquivos de nuvem offline ficam de fora. Pelo menos uma cópia de cada grupo deve ser mantida.',
    dupEmpty: 'Escolha uma pasta para começar', dupEmptyHint: 'Seus arquivos só serão removidos depois que você selecionar as cópias e confirmar.',
    dupListing: 'Lendo as pastas…', dupHashing: 'Comparando o conteúdo dos arquivos…',
    dupProgress: '{files} arquivos encontrados · {checked} de {total} candidatos amostrados',
    dupCancel: 'Cancelar busca', dupCancelled: 'Busca cancelada. Nenhum arquivo foi removido.',
    dupGroups: 'Grupos duplicados', dupCopies: 'Cópias extras', dupRecoverable: 'Espaço potencial',
    dupSummary: '{files} arquivos analisados · {seconds} s · {skipped} itens ignorados',
    dupLimited: 'A busca parou em 250.000 itens. Os resultados são parciais; escolha uma pasta menor para analisar tudo.',
    dupNone: 'Nenhum duplicado encontrado', dupNoneHint: 'Não foram encontrados arquivos idênticos e não vazios entre os arquivos acessíveis desta busca.',
    dupAuto: 'Selecionar cópias extras', dupClear: 'Limpar seleção',
    dupAutoHint: 'Mantém o primeiro caminho de cada grupo. Revise a seleção antes de remover. Até 5.000 cópias por operação.',
    dupGroup: '{n} cópias · {size} cada', dupWaste: '{size} em cópias extras',
    dupKeep: 'Manter', dupSelected: 'Remover', dupSelect: 'Selecionar {path} para remoção',
    dupKeeper: 'Mantenha pelo menos uma cópia neste grupo', dupReveal: 'Mostrar no Explorer',
    dupSelectedTotal: '{n} cópias selecionadas · {size}', dupRecycle: 'Mover para a Lixeira',
    dupConfirm: 'Mover {n} cópias selecionadas ({size}) para a Lixeira?\n\nPelo menos uma cópia verificada de cada grupo será mantida. Arquivos alterados ou indisponíveis serão ignorados. Se a Lixeira não aceitar um arquivo, o Windows pode perguntar se deseja excluí-lo permanentemente.\n\n',
    dupWorking: 'Conferindo e removendo as cópias selecionadas…', dupResult: '{n} cópias removidas · {size}',
    dupFailures: 'Não foi possível remover {n} cópias', dupPrev: 'Anterior', dupNext: 'Próxima',
    dupPage: 'Página {page} de {total}', dupFilter: 'Filtrar por nome ou caminho',
    dupNoMatch: 'Nenhum grupo corresponde ao filtro.', dupPathRequired: 'Escolha uma pasta ou digite o caminho completo.',
    dupError_busy: 'Já existe uma operação em andamento.', dupError_invalidPath: 'Digite o caminho completo de uma pasta local, como C:\\Users\\…\\Downloads.',
    dupError_invalidSelection: 'Selecione entre 1 e 5.000 cópias extras.', dupError_keepOne: 'Mantenha pelo menos uma cópia de cada grupo.',
    dupError_expiredSelection: 'Esta busca não é mais a atual. Pesquise novamente.', dupError_noScan: 'Busque arquivos duplicados primeiro.',
    dupError_selectionChanged: 'O arquivo mudou desde a busca. Pesquise novamente.', dupError_keeperChanged: 'Não há uma cópia inalterada para manter. Pesquise novamente.',
    dupError_protectedPath: 'Este caminho é protegido.', dupError_hardLink: 'Arquivos com hard links são protegidos.',
    dupError_reparsePoint: 'Links e arquivos de nuvem offline ficam de fora.', dupError_aborted: 'O Windows cancelou ou não conseguiu concluir a remoção.',
  } },
  es: { ui: {
    duplicates: 'Duplicados', dupHeading: 'Mismo contenido. Más espacio.',
    dupIntro: 'Encuentra archivos idénticos, revisa cada copia y conserva las que necesitas.',
    dupFolder: 'Carpeta para buscar', dupBrowse: 'Examinar…', dupScan: 'Buscar duplicados',
    dupHint: 'Incluye subcarpetas. Los nombres pueden diferir: se compara el contenido de los archivos.',
    dupSafety: 'Se excluyen archivos vacíos, enlaces, archivos protegidos y archivos de nube sin conexión. Debe conservarse al menos una copia de cada grupo.',
    dupEmpty: 'Elige una carpeta para empezar', dupEmptyHint: 'Los archivos solo se eliminan después de seleccionar las copias y confirmar.',
    dupListing: 'Leyendo carpetas…', dupHashing: 'Comparando el contenido…',
    dupProgress: '{files} archivos encontrados · {checked} de {total} candidatos muestreados',
    dupCancel: 'Cancelar búsqueda', dupCancelled: 'Búsqueda cancelada. No se eliminaron archivos.',
    dupGroups: 'Grupos duplicados', dupCopies: 'Copias extra', dupRecoverable: 'Espacio potencial',
    dupSummary: '{files} archivos analizados · {seconds} s · {skipped} elementos omitidos',
    dupLimited: 'La búsqueda se detuvo en 250.000 elementos. Los resultados son parciales; elige una carpeta menor.',
    dupNone: 'No se encontraron duplicados', dupNoneHint: 'No se encontraron archivos idénticos y no vacíos entre los archivos accesibles de esta búsqueda.',
    dupAuto: 'Seleccionar copias extra', dupClear: 'Limpiar selección',
    dupAutoHint: 'Conserva la primera ruta de cada grupo. Revisa la selección antes de eliminar. Hasta 5.000 copias por operación.',
    dupGroup: '{n} copias · {size} cada una', dupWaste: '{size} en copias extra',
    dupKeep: 'Conservar', dupSelected: 'Eliminar', dupSelect: 'Seleccionar {path} para eliminar',
    dupKeeper: 'Conserva al menos una copia de este grupo', dupReveal: 'Mostrar en Explorer',
    dupSelectedTotal: '{n} copias seleccionadas · {size}', dupRecycle: 'Mover a la Papelera',
    dupConfirm: '¿Mover {n} copias seleccionadas ({size}) a la Papelera?\n\nSe conservará al menos una copia verificada de cada grupo. Se omiten archivos modificados o no disponibles. Si la Papelera no acepta un archivo, Windows puede preguntar si deseas eliminarlo permanentemente.\n\n',
    dupWorking: 'Verificando y eliminando las copias seleccionadas…', dupResult: '{n} copias eliminadas · {size}',
    dupFailures: 'No se pudieron eliminar {n} copias', dupPrev: 'Anterior', dupNext: 'Siguiente',
    dupPage: 'Página {page} de {total}', dupFilter: 'Filtrar por nombre o ruta',
    dupNoMatch: 'Ningún grupo coincide con el filtro.', dupPathRequired: 'Elige una carpeta o escribe la ruta completa.',
    dupError_busy: 'Ya hay una operación en curso.', dupError_invalidPath: 'Escribe la ruta completa de una carpeta local, como C:\\Users\\…\\Downloads.',
    dupError_invalidSelection: 'Selecciona entre 1 y 5.000 copias extra.', dupError_keepOne: 'Conserva al menos una copia de cada grupo.',
    dupError_expiredSelection: 'La búsqueda ya no está vigente. Busca de nuevo.', dupError_noScan: 'Busca archivos duplicados primero.',
    dupError_selectionChanged: 'El archivo cambió desde la búsqueda. Busca de nuevo.', dupError_keeperChanged: 'No hay una copia sin cambios para conservar. Busca de nuevo.',
    dupError_protectedPath: 'Esta ruta está protegida.', dupError_hardLink: 'Los archivos con enlaces físicos están protegidos.',
    dupError_reparsePoint: 'Se excluyen enlaces y archivos de nube sin conexión.', dupError_aborted: 'Windows canceló o no pudo completar la eliminación.',
  } },
});

(() => {
  const PAGE_SIZE = 12, MAX_SELECTION = 5000;
  let path = '', report = null, selected = new Set(), mode = '', error = '', result = null;
  let progress = null, filter = '', page = 0, cancelRequested = false;
  const paint = () => { if (current === 'duplicates') render(); };
  const issue = (value) => I18N.en.ui[`dupError_${value}`] ? t(`dupError_${value}`) : String(value);
  const name = (path) => path.split(/[\\/]/).pop();
  const selectedFiles = () => (report?.groups || []).flatMap((g) => g.files.filter((f) => selected.has(f.id)).map((f) => ({ ...f, size: g.size })));
  const selectionBytes = () => selectedFiles().reduce((sum, f) => sum + f.size, 0);

  function selectionBar() {
    const bar = $('selbar');
    bar.hidden = !selected.size;
    if (!selected.size) return;
    bar.innerHTML = `<span class="readout sel-count"><b>${esc(t('dupSelectedTotal', { n: num(selected.size), size: bytes(selectionBytes()) }))}</b></span>` +
      `<button class="btn small" data-dup="clear"${mode ? ' disabled' : ''}>${esc(t('dupClear'))}</button>` +
      `<button class="btn primary small" data-dup="recycle"${mode ? ' disabled' : ''}>${esc(t('dupRecycle'))}</button>`;
  }

  function resultsMarkup() {
    if (!report) return `<div class="dup-empty">${svg(ICONS.duplicates)}<h3>${esc(t('dupEmpty'))}</h3><p>${esc(t('dupEmptyHint'))}</p></div>`;
    const copies = report.groups.reduce((n, g) => n + g.files.length - 1, 0);
    const potential = report.groups.reduce((n, g) => n + g.size * (g.files.length - 1), 0);
    return `<div class="dup-stats"><div><b>${num(report.groups.length)}</b><span>${esc(t('dupGroups'))}</span></div>` +
      `<div><b>${num(copies)}</b><span>${esc(t('dupCopies'))}</span></div><div class="dup-potential"><b>${esc(bytes(potential))}</b><span>${esc(t('dupRecoverable'))}</span></div></div>` +
      `<p class="note dup-summary" title="${esc(report.path)}">${esc(report.path)}<br>${esc(t('dupSummary', { files: num(report.files), seconds: num(report.elapsedMs / 1000, 1), skipped: num(report.skipped) }))}</p>` +
      (report.limited ? `<p class="dup-warning" role="status">${esc(t('dupLimited'))}</p>` : '') +
      (report.groups.length ? `<div class="dup-controls"><input class="field" id="dup-filter" type="search" value="${esc(filter)}" placeholder="${esc(t('dupFilter'))}" aria-label="${esc(t('dupFilter'))}"${mode ? ' disabled' : ''}>` +
        `<button class="btn" data-dup="auto"${mode ? ' disabled' : ''}>${esc(t('dupAuto'))}</button></div><p class="note">${esc(t('dupAutoHint'))}</p><div id="dup-groups"></div>` :
        `<div class="dup-empty">${svg(ICONS.ok)}<h3>${esc(t('dupNone'))}</h3><p>${esc(t('dupNoneHint'))}</p></div>`);
  }

  function renderGroups() {
    const target = $('dup-groups');
    if (!target || !report) return;
    const query = filter.trim().toLowerCase();
    const groups = report.groups.filter((g) => !query || g.files.some((f) => f.path.toLowerCase().includes(query)));
    const pages = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, pages - 1));
    target.innerHTML = groups.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((g) => {
      const count = g.files.reduce((n, f) => n + Number(selected.has(f.id)), 0);
      return `<section class="card dup-group"><header><div><h3>${esc(name(g.files[0].path))}</h3><span class="note">${esc(t('dupGroup', { n: num(g.files.length), size: bytes(g.size) }))}</span></div>` +
        `<span class="readout dup-waste">${esc(t('dupWaste', { size: bytes(g.size * (g.files.length - 1)) }))}</span></header>` +
        g.files.map((f) => {
          const picked = selected.has(f.id), last = !picked && count === g.files.length - 1;
          return `<div class="dup-file${picked ? ' picked' : ''}"><label title="${esc(last ? t('dupKeeper') : f.path)}">` +
            `<input type="checkbox" data-dup-pick="${f.id}"${picked ? ' checked' : ''}${mode || last ? ' disabled' : ''} aria-label="${esc(t('dupSelect', { path: f.path }))}">` +
            `<span class="dup-file-text"><b>${esc(name(f.path))}</b><span>${esc(f.path)}</span></span></label>` +
            `<span class="dup-badge${picked ? ' remove' : ''}">${esc(t(picked ? 'dupSelected' : 'dupKeep'))}</span>` +
            `<button class="btn small" data-dup-reveal="${f.id}" aria-label="${esc(t('dupReveal'))}" title="${esc(t('dupReveal'))}">${svg(ICONS.visual)}</button></div>`;
        }).join('') + '</section>';
    }).join('') || `<p class="dup-empty">${esc(t('dupNoMatch'))}</p>`;
    if (pages > 1) target.innerHTML += `<div class="dup-pagination"><button class="btn small" data-dup="prev"${page === 0 || mode ? ' disabled' : ''}>${esc(t('dupPrev'))}</button>` +
      `<span>${esc(t('dupPage', { page: num(page + 1), total: num(pages) }))}</span><button class="btn small" data-dup="next"${page + 1 === pages || mode ? ' disabled' : ''}>${esc(t('dupNext'))}</button></div>`;
  }

  function renderPage() {
    const off = mode ? ' disabled' : '';
    pageEl.innerHTML = `<div class="dup-intro"><span>${svg(ICONS.duplicates)}</span><div><h2>${esc(t('dupHeading'))}</h2><p>${esc(t('dupIntro'))}</p></div></div>` +
      `<section class="card dup-search"><form id="dup-form"><label for="dup-path">${esc(t('dupFolder'))}</label><div class="dup-path-row">` +
      `<input class="field" id="dup-path" value="${esc(path)}" placeholder="C:\\Users\\…\\Downloads" spellcheck="false" autocomplete="off"${off}>` +
      `<button type="button" class="btn" data-dup="browse"${off}>${esc(t('dupBrowse'))}</button><button class="btn primary" type="submit"${off}>${esc(t('dupScan'))}</button></div></form>` +
      `<p class="note">${esc(t('dupHint'))}</p></section>` +
      `<div id="dup-status" role="status" aria-live="polite"></div>` +
      (error ? `<div class="card dup-error" role="alert">${esc(issue(error))}</div>` : '') +
      (result ? `<section class="card dup-result" role="status"><b>${esc(t('dupResult', { n: num(result.removed.length), size: bytes(result.bytes) }))}</b>` +
        (result.errors.length ? `<details open><summary>${esc(t('dupFailures', { n: num(result.errors.length) }))}</summary><ul>${result.errors.map((f) => `<li><span>${esc(f.path)}</span><small>${esc(issue(f.error))}</small></li>`).join('')}</ul></details>` : '') + '</section>' : '') +
      (mode === 'scan' ? '' : resultsMarkup()) + `<p class="note dup-safety">${esc(t('dupSafety'))}</p>`;
    $('dup-path').addEventListener('input', (e) => { path = e.target.value; });
    $('dup-form').addEventListener('submit', (e) => { e.preventDefault(); act('scan'); });
    $('dup-filter')?.addEventListener('input', (e) => { filter = e.target.value; page = 0; renderGroups(); });
    renderProgress(); renderGroups(); selectionBar();
  }

  function renderProgress() {
    if (current !== 'duplicates' || !$('dup-status')) return;
    const p = progress || { phase: 'listing', files: 0, checked: 0, total: 0, current: '' };
    $('dup-status').innerHTML = mode === 'scan' ? `<section class="card dup-progress" aria-busy="true"><div><b>${esc(t(p.phase === 'listing' ? 'dupListing' : 'dupHashing'))}</b>` +
      `<button class="btn small" data-dup="cancel"${cancelRequested ? ' disabled' : ''}>${esc(t('dupCancel'))}</button></div><progress aria-label="${esc(t('dupHashing'))}"></progress>` +
      `<p>${esc(t('dupProgress', { files: num(p.files), checked: num(p.checked), total: num(p.total) }))}</p><small title="${esc(p.current)}">${esc(p.current)}</small></section>` :
      mode === 'delete' ? `<p class="dup-warning" aria-busy="true">${esc(t('dupWorking'))}</p>` : '';
  }

  async function act(action) {
    if (action === 'cancel' && mode === 'scan') {
      cancelRequested = true; renderProgress();
      try { await invoke('cancel_duplicates'); } catch (e) { error = String(e); cancelRequested = false; paint(); }
      return;
    }
    if (mode) return;
    if (action === 'clear') { selected.clear(); renderGroups(); selectionBar(); return; }
    if (action === 'prev' || action === 'next') { page += action === 'next' ? 1 : -1; renderGroups(); pageEl.scrollTop = 0; return; }
    if (action === 'auto') {
      selected.clear();
      for (const g of report?.groups || []) for (const f of g.files.slice(1)) if (selected.size < MAX_SELECTION) selected.add(f.id);
      renderGroups(); selectionBar(); return;
    }
    if (action === 'recycle') {
      const files = selectedFiles();
      if (!report || !files.length) return;
      const scanId = report.scanId, ids = files.map((f) => f.id);
      const text = t('dupConfirm', { n: num(files.length), size: bytes(selectionBytes()) }) + files.map((f) => f.path).join('\n');
      mode = 'confirm'; paint();
      $('modal').classList.add('dup-confirm');
      const confirmation = confirmBox(t('dupRecycle'), text, t('dupRecycle'), true);
      $('modal-cancel').focus();
      const confirmed = await confirmation;
      $('modal').classList.remove('dup-confirm');
      if (!confirmed) { mode = ''; paint(); return; }
      mode = 'delete'; error = ''; paint();
      try {
        result = await invoke('recycle_duplicates', { scanId, ids });
        report = result.report;
        // Retry requires deliberately selecting the remaining copies again.
        selected.clear();
      } catch (e) { error = String(e); }
      finally { mode = ''; paint(); }
      return;
    }
    if (action === 'browse') {
      mode = 'browse'; paint();
      try { const picked = await invoke('pick_scan_folder', { start: path || null }); if (picked) path = picked; }
      catch (e) { error = String(e); }
      finally { mode = ''; paint(); }
      return;
    }
    if (action !== 'scan') return;
    if (!path.trim()) { error = t('dupPathRequired'); paint(); $('dup-path').focus(); return; }
    mode = 'scan'; error = ''; report = null; result = null; selected.clear(); progress = null; page = 0; filter = ''; cancelRequested = false; paint();
    try { report = await invoke('scan_duplicates', { path: path.trim() }); }
    catch (e) { if (String(e) === 'cancelled') toast(t('dupCancelled')); else error = String(e); }
    finally { mode = ''; paint(); }
  }

  document.addEventListener('click', (e) => {
    if (current !== 'duplicates') return;
    const action = e.target.closest('[data-dup]');
    if (action) { act(action.dataset.dup); return; }
    const reveal = e.target.closest('[data-dup-reveal]');
    if (reveal) {
      const file = report?.groups.flatMap((g) => g.files).find((f) => f.id === Number(reveal.dataset.dupReveal));
      if (file) attempt(() => invoke('reveal', { path: file.path, open: false }));
    }
  });
  pageEl.addEventListener('change', (e) => {
    if (current !== 'duplicates' || mode || !e.target.matches('[data-dup-pick]')) return;
    const id = Number(e.target.dataset.dupPick), group = report?.groups.find((g) => g.files.some((f) => f.id === id));
    if (!group) return;
    if (e.target.checked) {
      if (selected.size >= MAX_SELECTION) toast(t('dupError_invalidSelection'));
      else if (group.files.filter((f) => selected.has(f.id)).length < group.files.length - 1) selected.add(id);
    } else selected.delete(id);
    renderGroups(); selectionBar();
    // Repainting a group should preserve keyboard focus on its checkbox.
    pageEl.querySelector(`[data-dup-pick="${id}"]`)?.focus();
  });
  listen('duplicates-progress', ({ payload }) => { if (mode === 'scan') { progress = payload; renderProgress(); } }).catch((e) => { error = String(e); paint(); });
  PAGES.duplicates = { render: renderPage, cls: 'duplicates' };
})();
