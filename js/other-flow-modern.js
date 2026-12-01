/* Modern LD (traditional/plan) and Policy flows. No Electron remote/Node in the renderer. */
(function () {
  'use strict';
  const SUPPORTED = new Set(['LD Traditional Flow', 'LD Plan Flow', 'Policy Flow']);

  function initialize() {
    const type = window.flow_type;
    if (!SUPPORTED.has(type)) return;
    const grids = window.handsontable_flows;
    const nav = document.getElementById('flow-tabs');
    const panes = document.getElementById('flows');
    const navbar = document.getElementById('flow-navbar');
    if (!Array.isArray(grids) || !grids.length || !nav || !panes || !navbar) {
      console.error('LD/Policy flow initialization failed: grid or navigation missing.');
      return;
    }

    const toolbar = document.createElement('div');
    toolbar.id = 'other-flow-toolbar';
    toolbar.style.cssText = 'position:relative;z-index:20;display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px;color:#f9fafb;font:13px Arial,sans-serif;';
    function action(id, label, style) {
      const button = document.createElement('button');
      button.id = id;
      button.type = 'button';
      button.className = 'btn btn-sm ' + (style || 'btn-secondary');
      button.textContent = label;
      toolbar.appendChild(button);
      return button;
    }
    const saveButton = action('other-flow-save', 'Save flow', 'btn-primary');
    const openButton = action('other-flow-open', 'Open flow');
    const addAffButton = action('other-flow-add-aff', '+ AFF tab');
    const addNegButton = action('other-flow-add-neg', '+ NEG tab');
    const renameButton = action('other-flow-rename', 'Rename tab');
    const removeButton = action('other-flow-remove', 'Delete tab');
    const info = document.createElement('span');
    info.id = 'other-flow-status';
    info.style.cssText = 'color:#cbd5e1;margin-left:4px;';
    info.textContent = type + ' ready';
    toolbar.appendChild(info);
    navbar.insertBefore(toolbar, nav);
    nav.style.flexWrap = 'wrap';
    nav.style.gap = '4px';
    const boldStyle = document.createElement('style');
    boldStyle.textContent = '.flexcel-other-bold { font-weight:700 !important; }';
    document.head.appendChild(boldStyle);

    const changeListeners = [];
    let tabCounter = 0;
    let rendering = false;
    const initialTabs = Array.from(nav.querySelectorAll('a[data-toggle="pill"]'));
    if (initialTabs.length !== grids.length) {
      info.textContent = 'Error: flow tabs do not match spreadsheet panes';
      console.error('Tabs and sheets out of sync:', initialTabs.length, grids.length);
      return;
    }

    function links() { return Array.from(nav.querySelectorAll('a[data-toggle="pill"]')); }
    function tabSide(a) {
      return a.dataset.side || (a.classList.contains('1NC') || a.id === 'NC' ? 'NEG' : 'AFF');
    }
    function currentIndex() {
      const current = links();
      const active = current.findIndex(link => link.classList.contains('active'));
      return active < 0 ? 0 : active;
    }
    function currentGrid() { return grids[currentIndex()]; }
    function message(value) { info.textContent = value; }
    function isSharing() {
      return typeof window.otherFlowCollabActive === 'function' && window.otherFlowCollabActive();
    }
    function allowStructureChange() {
      if (isSharing()) {
        message('Disconnect from collaboration before changing tabs or rows.');
        return false;
      }
      return true;
    }
    function columnsFor(side) {
      if (type === 'Policy Flow') return ['1AC', '1NC', '2AC', '2NC/1NR', '1AR', '2NR', '2AR'];
      return side === 'NEG' ? ['1NC', '1AR', '2NR', '2AR'] : ['AC', '1NR', '1AR', '2NR', '2AR'];
    }
    function hookGrid(grid) {
      grid.addHook('afterChange', (changes, source) => {
        if (!changes || rendering || source === 'loadData' || source === 'other-remote') return;
        message('Unsaved changes');
        const index = grids.indexOf(grid);
        if (index >= 0) changeListeners.forEach(callback => callback(index, changes, source));
      });
      for (const hook of ['beforeCreateRow', 'beforeRemoveRow', 'beforeCreateCol', 'beforeRemoveCol']) {
        grid.addHook(hook, () => {
          if (isSharing()) {
            message('Disconnect before changing rows or columns in a shared room.');
            return false;
          }
        });
      }
    }
    grids.forEach(hookGrid);
    if (!initialTabs.some(a => a.classList.contains('active'))) initialTabs[0].classList.add('active');

    function selectTab(index) {
      const anchor = links()[index];
      if (!anchor) return;
      if (window.jQuery && typeof window.jQuery.fn.tab === 'function') {
        window.jQuery(anchor).tab('show');
      } else {
        links().forEach(link => link.classList.toggle('active', link === anchor));
        panes.querySelectorAll('.flow').forEach(pane => {
          const selected = pane.id === anchor.getAttribute('href').slice(1);
          pane.classList.toggle('active', selected);
          pane.classList.toggle('show', selected);
        });
      }
      resize();
    }
    function resize() {
      const panel = document.getElementById('df');
      if (!panel || !grids.length) return;
      const availableWidth = Math.max(350, panel.clientWidth - 32);
      const availableHeight = Math.max(260, window.innerHeight - panes.getBoundingClientRect().top - 24);
      grids.forEach(grid => {
        const columns = grid.countCols();
        grid.updateSettings({
          width: availableWidth,
          height: availableHeight,
          colWidths: Math.max(105, Math.floor(availableWidth / Math.max(1, columns)))
        });
      });
    }
    function createTab(name, side, data) {
      if (grids.length >= 24) throw new Error('Maximum 24 flow tabs');
      const tabNumber = ++tabCounter;
      const tabId = 'flexcel-flow-link-' + tabNumber;
      const paneId = 'flexcel-flow-pane-' + tabNumber;
      const item = document.createElement('li');
      item.className = 'nav-item';
      const link = document.createElement('a');
      link.id = tabId;
      link.className = 'nav-link text-white';
      link.setAttribute('data-toggle', 'pill');
      link.setAttribute('role', 'tab');
      link.setAttribute('aria-controls', paneId);
      link.dataset.side = side;
      link.href = '#' + paneId;
      link.textContent = name;
      item.appendChild(link);
      nav.appendChild(item);
      const pane = document.createElement('div');
      pane.id = paneId;
      pane.className = (side === 'NEG' ? 'NC' : 'AC') + ' flow tab-pane fade';
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', tabId);
      panes.appendChild(pane);
      const headers = columnsFor(side);
      const options = {
        colHeaders: headers,
        minCols: headers.length,
        maxCols: headers.length,
        minRows: 35,
        maxRows: 250,
        width: 500,
        height: 500,
        colWidths: 140,
        minSpareRows: true,
        fillHandle: { autoInsertRow: !isSharing() },
        cells: function () { return { renderer: side === 'NEG' ? 'nc_flowRenderer' : 'ac_flowRenderer' }; }
      };
      if (data) options.data = data.map(row => row.slice());
      const grid = new Handsontable(pane, options);
      grids.push(grid);
      hookGrid(grid);
      return grid;
    }
    function snapshot() {
      const data = grids.map(grid => grid.getData());
      const allTabs = links().map(anchor => ({ name: anchor.textContent.trim(), side: tabSide(anchor) }));
      const bold = grids.map(grid => {
        const cells = [];
        for (let row = 0; row < grid.countRows(); row++) {
          for (let col = 0; col < grid.countCols(); col++) {
            const meta = grid.getCellMeta(row, col);
            if (meta && meta.className === 'flexcel-other-bold') cells.push([row, col]);
          }
        }
        return cells;
      });
      return {
        flow_type: type,
        'flow-data': data,
        tabs: allTabs,
        boldElements: bold,
        'tab-names': allTabs.map(tab => tab.name),
        'tab-types': allTabs.map(tab => tab.side === 'NEG' ? '1NC' : '1AC')
      };
    }
    function commitEditors() {
      grids.forEach(grid => {
        const editor = grid.getActiveEditor && grid.getActiveEditor();
        if (editor && editor.isOpened && editor.isOpened()) editor.finishEditing();
      });
    }
    function validateSnapshot(flow) {
      if (!flow || flow.flow_type !== type || !Array.isArray(flow['flow-data'])) {
        throw new Error('This is not a compatible ' + type + ' flow.');
      }
      let tabSpecs = flow.tabs;
      if (!Array.isArray(tabSpecs)) {
        const names = flow['tab-names'];
        const types = flow['tab-types'];
        if (Array.isArray(names) && Array.isArray(types) && names.length === flow['flow-data'].length) {
          tabSpecs = names.map((name, i) => ({ name, side: types[i] === '1NC' ? 'NEG' : 'AFF' }));
        } else if (flow['flow-data'].length === links().length) {
          tabSpecs = links().map(link => ({ name: link.textContent.trim(), side: tabSide(link) }));
        }
      }
      if (!Array.isArray(tabSpecs) || tabSpecs.length !== flow['flow-data'].length ||
          tabSpecs.length < 2 || tabSpecs.length > 24) throw new Error('Invalid tab count.');
      tabSpecs.forEach((tab, index) => {
        if (!tab || !['AFF', 'NEG'].includes(tab.side) ||
            typeof tab.name !== 'string' || !tab.name.trim() || tab.name.length > 64) {
          throw new Error('Invalid tab at position ' + (index + 1));
        }
        const rows = flow['flow-data'][index];
        if (!Array.isArray(rows) || !rows.length || rows.length > 250 || rows.some(row =>
          !Array.isArray(row) || row.length > 30 || row.some(cell =>
            cell !== null && typeof cell !== 'string' && typeof cell !== 'number' && typeof cell !== 'boolean'))) {
          throw new Error('Invalid grid data for tab ' + tab.name);
        }
      });
      return tabSpecs;
    }
    function loadSnapshot(flow) {
      const tabs = validateSnapshot(flow);
      rendering = true;
      try {
        grids.forEach(grid => grid.destroy());
        grids.splice(0, grids.length);
        nav.replaceChildren();
        panes.replaceChildren();
        tabs.forEach((tab, index) => createTab(tab.name, tab.side, flow['flow-data'][index]));
        const bold = Array.isArray(flow.boldElements) ? flow.boldElements : [];
        grids.forEach((grid, index) => {
          for (const cell of bold[index] || []) {
            if (!Array.isArray(cell) || cell.length !== 2) continue;
            const [row, col] = cell;
            if (Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 &&
                row < grid.countRows() && col < grid.countCols()) {
              grid.setCellMeta(row, col, 'className', 'flexcel-other-bold');
            }
          }
          grid.render();
        });
        selectTab(0);
      } finally {
        rendering = false;
      }
      resize();
    }
    function addTab(side) {
      if (!allowStructureChange()) return;
      try {
        const count = links().filter(anchor => tabSide(anchor) === side).length + 1;
        createTab(side + ' Flow ' + count, side);
        selectTab(grids.length - 1);
        message('Added ' + side + ' flow tab');
      } catch (error) { message(error.message); }
    }
    function renameTab() {
      if (!allowStructureChange()) return;
      const anchor = links()[currentIndex()];
      const result = prompt('New tab name:', anchor.textContent.trim());
      if (result === null) return;
      const name = result.trim();
      if (!name || name.length > 64) { alert('Tab names must be 1-64 characters.'); return; }
      anchor.textContent = name;
      message('Tab renamed');
    }
    function removeTab() {
      if (!allowStructureChange()) return;
      if (grids.length <= 2) { alert('Keep at least two flow tabs.'); return; }
      const index = currentIndex();
      const anchor = links()[index];
      if (!confirm('Delete the entire "' + anchor.textContent.trim() + '" flow tab and its notes?')) return;
      const pane = document.getElementById(anchor.getAttribute('href').slice(1));
      grids[index].destroy();
      grids.splice(index, 1);
      if (pane) pane.remove();
      anchor.parentElement.remove();
      selectTab(Math.max(0, index - 1));
      message('Tab deleted (unsaved)');
    }
    async function saveFlow() {
      try {
        if (!window.debateFiles) throw new Error('File operations are unavailable.');
        commitEditors();
        const response = await window.debateFiles.save(snapshot());
        message(response && !response.canceled ? 'Saved ' + response.name : 'Save canceled');
      } catch (error) { message('Save failed: ' + error.message); console.error(error); }
    }
    async function openFlow() {
      if (!allowStructureChange()) return;
      if (!confirm('Open a saved flow? Unsaved edits to this flow will be replaced.')) return;
      try {
        if (!window.debateFiles) throw new Error('File operations are unavailable.');
        const response = await window.debateFiles.open(type);
        if (!response || response.canceled) { message('Open canceled'); return; }
        loadSnapshot(response.flow);
        message('Opened ' + response.name);
      } catch (error) { message('Open failed: ' + error.message); console.error(error); }
    }
    function insertRow() {
      if (!allowStructureChange()) return;
      const grid = currentGrid();
      const selected = grid.getSelected();
      const row = Array.isArray(selected) ? Math.max(1, selected[0]) : 1;
      const col = Array.isArray(selected) ? Math.max(0, selected[1]) : 0;
      grid.alter('insert_row', row, 1);
      grid.selectCell(row, col);
    }
    function toggleBold() {
      if (!allowStructureChange()) return;
      const grid = currentGrid();
      const selected = grid.getSelected();
      if (!Array.isArray(selected)) return;
      const [row, col] = selected;
      if (row < 0 || col < 0) return;
      const current = grid.getCellMeta(row, col).className;
      grid.setCellMeta(row, col, 'className', current === 'flexcel-other-bold' ? '' : 'flexcel-other-bold');
      grid.render();
      message('Formatting changed (unsaved)');
    }

    saveButton.addEventListener('click', saveFlow);
    openButton.addEventListener('click', openFlow);
    addAffButton.addEventListener('click', () => addTab('AFF'));
    addNegButton.addEventListener('click', () => addTab('NEG'));
    renameButton.addEventListener('click', renameTab);
    removeButton.addEventListener('click', removeTab);
    nav.addEventListener('click', () => setTimeout(resize, 30));
    window.addEventListener('resize', () => requestAnimationFrame(resize));
    document.addEventListener('keydown', event => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.target.closest && (event.target.closest('.doc-container') || event.target.matches('input,textarea'))) return;
      const key = event.key.toLowerCase();
      const actions = {
        s: saveFlow, d: openFlow, m: insertRow, b: toggleBold,
        o: () => selectTab((currentIndex() + grids.length - 1) % grids.length),
        p: () => selectTab((currentIndex() + 1) % grids.length)
      };
      if (actions[key]) { event.preventDefault(); event.stopPropagation(); actions[key](); }
    }, true);

    window.otherFlow = Object.freeze({
      type,
      getGrids: () => grids,
      snapshot,
      loadSnapshot,
      commitEditors,
      onCellChange: callback => changeListeners.push(callback),
      status: message,
      isSharing,
      resize
    });

    ['df', 'flow-navbar', 'flows', 'sd'].forEach(id => {
      const element = document.getElementById(id);
      if (element) element.style.visibility = 'visible';
    });
    document.querySelectorAll('.loader').forEach(loader => loader.remove());
    requestAnimationFrame(resize);
    console.log(type + ': modern controls and native Save/Open ready.');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
