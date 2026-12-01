/* Flexcel speech documents: two starter tabs, add more when needed. */
(function () {
  'use strict';

  function initialize() {
    const navigation = document.getElementById('pills-tab');
    const paneContainer = document.querySelector('#doc-navbar .docs');
    if (!navigation || !paneContainer) return;

    // The older Flexcel pages ship five empty tabs. Keep the first two,
    // and make subsequent documents opt-in rather than destroying any data.
    for (let number = 3; number <= 5; number++) {
      const oldTab = document.getElementById('d' + number);
      const oldText = document.getElementById('doc' + number);
      if (oldTab) oldTab.remove();
      if (oldText) {
        const oldPane = oldText.closest('.doc');
        if (oldPane) oldPane.remove();
      }
    }

    const layout = document.createElement('style');
    layout.textContent = `
      #doc-navbar { display: flex; flex-direction: column; min-height: 0; }
      #pills-tab { flex: 0 0 auto; flex-wrap: wrap; gap: 4px; }
      #doc-navbar > .docs { flex: 1 1 auto; min-height: 180px; height: auto; }
      #pills-tab #flexcel-add-doc { margin: 2px 4px; white-space: nowrap; }
    `;
    document.head.appendChild(layout);

    const activeEditors = new Map();
    function setupEditor(number) {
      try {
        activeEditors.set(number, textboxio.replace('#doc' + number));
      } catch (error) {
        console.error('Could not initialize speech document ' + number, error);
        const textarea = document.getElementById('doc' + number);
        if (textarea) {
          textarea.style.display = 'block';
          textarea.style.width = '100%';
          textarea.style.height = '100%';
        }
      }
      // Do not remove editor containers: those are the actual rich-text UI.
      document.querySelectorAll('.ephox-polish-html-switch')
        .forEach(node => node.remove());
    }

    setupEditor(1);
    setupEditor(2);
    let documentCount = 2;
    const MAX_DOCUMENTS = 20;

    const newTabItem = document.createElement('li');
    newTabItem.className = 'nav-item';
    const addButton = document.createElement('button');
    addButton.id = 'flexcel-add-doc';
    addButton.type = 'button';
    addButton.className = 'btn btn-outline-info btn-sm';
    addButton.textContent = '+ Add Doc';
    addButton.title = 'Create another speech document (this device only)';
    newTabItem.appendChild(addButton);
    navigation.appendChild(newTabItem);

    addButton.addEventListener('click', function () {
      if (documentCount >= MAX_DOCUMENTS) {
        alert('You can have up to ' + MAX_DOCUMENTS + ' speech documents in one flow window.');
        return;
      }
      const number = ++documentCount;
      const tabName = 'Doc ' + number;
      const paneId = 'flexcel-speech-doc-' + number;
      const tabId = 'flexcel-speech-tab-' + number;

      const tabItem = document.createElement('li');
      tabItem.id = 'd' + number;
      tabItem.className = 'nav-item';
      const tab = document.createElement('a');
      tab.id = tabId;
      tab.className = 'doc-a nav-link text-white';
      tab.setAttribute('data-toggle', 'pill');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', paneId);
      tab.setAttribute('aria-selected', 'false');
      tab.href = '#' + paneId;
      tab.textContent = tabName;
      tabItem.appendChild(tab);
      navigation.insertBefore(tabItem, newTabItem);

      const pane = document.createElement('div');
      pane.id = paneId;
      pane.className = 'doc tab-pane fade';
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', tabId);
      const form = document.createElement('form');
      const textarea = document.createElement('textarea');
      textarea.id = 'doc' + number;
      form.appendChild(textarea);
      pane.appendChild(form);
      paneContainer.appendChild(pane);
      setupEditor(number);

      // Bootstrap's pill implementation keeps the document contents mounted,
      // so switching between docs doesn't discard typed text.
      if (window.jQuery && typeof window.jQuery.fn.tab === 'function') {
        window.jQuery(tab).tab('show');
      } else {
        navigation.querySelectorAll('a.doc-a').forEach(link => {
          const selected = link === tab;
          link.classList.toggle('active', selected);
          link.setAttribute('aria-selected', String(selected));
        });
        paneContainer.querySelectorAll('.doc').forEach(item => {
          item.classList.toggle('active', item === pane);
          item.classList.toggle('show', item === pane);
        });
      }
      window.dispatchEvent(new Event('resize'));
    });

    console.log('Flexcel speech docs: 2 initial tabs, Add Doc ready.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
})();
