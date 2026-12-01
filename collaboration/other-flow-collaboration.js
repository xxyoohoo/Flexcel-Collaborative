/* Collaboration client for LD and Policy flow sheets. Shares committed cell values. */
(function () {
  'use strict';

  function initialize() {
    const flow = window.otherFlow;
    const toolbar = document.getElementById('other-flow-toolbar');
    if (!flow || !toolbar) return;

    const openButton = document.createElement('button');
    openButton.id = 'other-flow-collaborate';
    openButton.className = 'btn btn-sm btn-info';
    openButton.type = 'button';
    openButton.textContent = 'Collaborate';
    const roomStatus = document.createElement('span');
    roomStatus.id = 'other-room-status';
    roomStatus.style.cssText = 'font-size:12px;color:#cbd5e1;';
    roomStatus.textContent = 'Not connected';
    toolbar.appendChild(openButton);
    toolbar.appendChild(roomStatus);

    const panel = document.createElement('div');
    panel.id = 'other-room-panel';
    panel.hidden = true;
    panel.style.cssText = 'position:relative;z-index:20;pointer-events:auto;background:#20252f;color:#eef2ff;border:1px solid #4b5563;border-radius:8px;padding:10px;margin:6px 0 12px;font:13px Arial,sans-serif;';
    panel.innerHTML = `
      <strong>Share this ${flow.type} round</strong>
      <label style="display:block;margin:6px 0 4px;">Server WebSocket address
        <input id="other-room-url" type="text" value="ws://127.0.0.1:8787" spellcheck="false" style="display:block;width:100%;padding:5px;background:#111827;color:white;border:1px solid #64748b;border-radius:4px;">
      </label>
      <small style="display:block;color:#cbd5e1;">For a remote partner, use the current wss:// Cloudflare tunnel. On Windows, just paste your partner's entire invite below.</small>
      <div style="display:flex;gap:6px;margin:8px 0;">
        <button type="button" class="btn btn-primary btn-sm" id="other-room-create">Create room</button>
        <button type="button" class="btn btn-secondary btn-sm" id="other-room-disconnect" disabled>Disconnect</button>
      </div>
      <label style="display:block;margin:4px 0;">Partner invitation
        <input id="other-room-join-input" type="text" spellcheck="false" placeholder="Paste complete FLEXCEL1 invitation" style="display:block;width:100%;padding:5px;background:#111827;color:white;border:1px solid #64748b;border-radius:4px;">
      </label>
      <button type="button" class="btn btn-primary btn-sm" id="other-room-join">Join room</button>
      <div id="other-room-invite-box" hidden style="margin-top:8px;">
        <label style="display:block;">Private invite
          <input id="other-room-invite" type="text" readonly style="display:block;width:100%;padding:5px;background:#111827;color:white;border:1px solid #64748b;border-radius:4px;">
        </label>
        <button type="button" class="btn btn-secondary btn-sm" id="other-room-copy">Copy invite</button>
      </div>
      <div id="other-room-detail" role="status" style="color:#cbd5e1;margin:7px 0;">Cell text syncs when you finish editing. Save a JSON backup frequently.</div>
      <small style="display:block;color:#aeb9cc;">Prototype: flow cell text only. Speech documents, formatting, and adding/removing tabs are NOT shared. Offline edits do not merge on reconnect.</small>
    `;
    toolbar.insertAdjacentElement('afterend', panel);
    const get = id => document.getElementById(id);
    const create = get('other-room-create');
    const join = get('other-room-join');
    const disconnect = get('other-room-disconnect');
    const url = get('other-room-url');
    const details = get('other-room-detail');
    const invite = get('other-room-invite');
    const invitationBox = get('other-room-invite-box');
    let socket = null;
    let connected = false;
    let connecting = false;
    let roomId = '';
    let revision = -1;
    let connectTimer = null;

    function note(msg) { details.textContent = msg; }
    function clearTimer() { if (connectTimer) clearTimeout(connectTimer); connectTimer = null; }
    function state() {
      create.disabled = connected || connecting;
      join.disabled = connected || connecting;
      disconnect.disabled = !connected && !connecting;
      disconnect.textContent = connecting ? 'Cancel connection' : 'Disconnect';
      url.disabled = connected || connecting;
      roomStatus.textContent = connected ? 'Connected · ' + roomId : connecting ? 'Connecting...' : 'Not connected';
    }
    function finish() {
      clearTimer();
      const old = socket;
      socket = null;
      connected = false;
      connecting = false;
      roomId = '';
      revision = -1;
      if (old && old.readyState < WebSocket.CLOSING) old.close(1000, 'Disconnected');
      state();
    }
    function randomHex(byteCount) {
      const bytes = new Uint8Array(byteCount);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    }
    function validAddress(raw) {
      let endpoint;
      try { endpoint = new URL(raw.trim()); }
      catch { throw new Error('Enter a valid ws:// or wss:// server address.'); }
      if (!['ws:', 'wss:'].includes(endpoint.protocol) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
        throw new Error('Server addresses must begin with ws:// or wss:// and have no query or credentials.');
      }
      return endpoint.toString();
    }
    function connect(mode, address, room, secret) {
      if (connected || connecting) throw new Error('Disconnect first.');
      const endpoint = validAddress(address);
      if (mode === 'create') flow.commitEditors();
      const initial = mode === 'create' ? flow.snapshot() : null;
      connecting = true;
      state();
      note('Connecting to ' + endpoint + ' ...');
      let candidate;
      try { candidate = new WebSocket(endpoint); }
      catch (error) { finish(); throw error; }
      socket = candidate;
      let connectedOnce = false;
      connectTimer = setTimeout(() => {
        if (socket !== candidate || connected) return;
        finish();
        note('Connection timed out. Check the current Cloudflare tunnel and try again.');
      }, 18000);
      candidate.addEventListener('open', () => {
        candidate.send(JSON.stringify({ type: mode, room, secret, ...(mode === 'create' ? { flow: initial } : {}) }));
      });
      candidate.addEventListener('message', event => {
        if (socket !== candidate) return;
        let msg;
        try { msg = JSON.parse(event.data); }
        catch { note('Invalid response from collaboration server.'); return; }
        if (msg.type === 'error') {
          const message = typeof msg.message === 'string' ? msg.message : 'Unknown error';
          finish();
          note('Server: ' + message);
          return;
        }
        if (msg.type === 'welcome') {
          try {
            if (msg.flow?.flow_type !== flow.type) throw new Error('This invite belongs to a different debate format.');
            if (mode === 'join') flow.loadSnapshot(msg.flow);
            clearTimer();
            connectedOnce = true;
            connected = true;
            connecting = false;
            roomId = room;
            revision = msg.rev;
            invite.value = 'FLEXCEL1|' + endpoint + '|' + room + '|' + secret;
            invitationBox.hidden = false;
            state();
            note('Joined! ' + msg.participants + '/2 participants. Live flow edits are enabled.');
            flow.resize();
          } catch (error) { finish(); note('Join failed: ' + error.message); }
        } else if (msg.type === 'presence' && connected) {
          note('Connected · ' + msg.participants + '/2 participants. Cell text syncs on Enter.');
        } else if (msg.type === 'cell' && connected && Number.isSafeInteger(msg.rev) && msg.rev > revision) {
          revision = msg.rev;
          const grid = flow.getGrids()[msg.sheet];
          if (!grid || !Array.isArray(msg.cells)) return;
          for (const item of msg.cells) {
            if (!Array.isArray(item) || item.length !== 3) continue;
            const [row, col, value] = item;
            if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 ||
                row >= grid.countRows() || col >= grid.countCols()) continue;
            if (grid.getDataAtCell(row, col) !== value) {
              grid.setDataAtCell(row, col, value, 'other-remote');
            }
          }
        }
      });
      candidate.addEventListener('error', () => {
        if (socket === candidate) note('Cannot contact collaboration server. Check your tunnel and invitation.');
      });
      candidate.addEventListener('close', event => {
        if (socket !== candidate) return;
        finish();
        note(connectedOnce
          ? 'Disconnected (WebSocket ' + event.code + '). Rejoin to sync again; unsynced edits may be replaced.'
          : 'Connection failed (WebSocket ' + event.code + '). Check the address and server.');
      });
    }

    openButton.addEventListener('click', () => { panel.hidden = !panel.hidden; flow.resize(); });
    create.addEventListener('click', () => {
      try { connect('create', url.value, randomHex(8), randomHex(24)); }
      catch (error) { note(error.message); }
    });
    join.addEventListener('click', () => {
      try {
        const parts = get('other-room-join-input').value.trim().split('|');
        if (parts.length !== 4 || parts[0] !== 'FLEXCEL1' ||
            !/^[a-f0-9]{12,24}$/.test(parts[2]) || !/^[a-f0-9]{40,64}$/.test(parts[3])) {
          throw new Error('Paste the complete FLEXCEL1 invitation from your partner.');
        }
        if (!confirm('Joining replaces every local tab and cell in this flow. Save a JSON backup first. Continue?')) return;
        connect('join', parts[1], parts[2], parts[3]);
      } catch (error) { note(error.message); }
    });
    disconnect.addEventListener('click', () => { finish(); note('Disconnected. Your local flow is still editable.'); });
    get('other-room-copy').addEventListener('click', async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(invite.value);
        note('Invitation copied. Share it privately.');
      } catch {
        invite.focus(); invite.select();
        note('Invite selected. Use Ctrl+C on Windows or Command+C on Mac.');
      }
    });
    flow.onCellChange((sheet, changes) => {
      if (!connected || !socket || socket.readyState !== WebSocket.OPEN) return;
      const grid = flow.getGrids()[sheet];
      if (!grid) return;
      const cells = [];
      for (const change of changes) {
        const [row, col] = change;
        if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 ||
            row >= grid.countRows() || col >= grid.countCols()) continue;
        const value = grid.getDataAtCell(row, col);
        if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) cells.push([row, col, value]);
      }
      if (cells.length) {
        try { socket.send(JSON.stringify({ type: 'cell', sheet, cells })); }
        catch (error) { note('Failed to send cell edits: ' + error.message); }
      }
    });
    window.otherFlowCollabActive = () => connected || connecting;
    window.addEventListener('beforeunload', () => {
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
    });
    state();
    console.log(flow.type + ': collaborative rooms ready.');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
