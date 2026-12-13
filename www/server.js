/* Клиент того же сервера, что и программа на компьютере. */
window.BlobsApi = {
  base: 'http://2.27.75.160',
  session: null,
  device: null,
  _shots: new Map(),
  _idb: null,
  _relayTimer: null,
  _presenceTimer: null,
  _deviceLabel: 'Телефон',

  restore() {
    try {
      this.session = JSON.parse(localStorage.getItem('blobs.session') || 'null');
      this.device = JSON.parse(localStorage.getItem('blobs.device') || 'null');
    } catch (_) {
      this.session = null;
      this.device = null;
    }
  },

  persist() {
    if (this.session) localStorage.setItem('blobs.session', JSON.stringify(this.session));
    else localStorage.removeItem('blobs.session');
    if (this.device) localStorage.setItem('blobs.device', JSON.stringify(this.device));
    else localStorage.removeItem('blobs.device');
  },

  clear() {
    this.session = null;
    this.device = null;
    this.stopRelay();
    this.stopPresence();
    this.persist();
  },

  headers(json) {
    const headers = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (this.session && this.session.sessionToken) headers.Authorization = 'Bearer ' + this.session.sessionToken;
    if (this.device) {
      headers['X-Device-Token'] = this.device.deviceToken;
      headers['X-Device-Id'] = this.device.deviceId;
    }
    return headers;
  },

  async raw(path, options) {
    const opts = options || {};
    const res = await fetch(this.base + path, {
      method: opts.method || 'GET',
      headers: Object.assign(this.headers(!!opts.body), opts.headers || {}),
      body: opts.body
    });
    return res;
  },

  async json(path, options) {
    const res = await this.raw(path, options);
    if (!res.ok) {
      let message = res.status === 401 ? 'Сессия закончилась. Войдите снова.' : 'Сервер ответил ' + res.status;
      try {
        const body = await res.json();
        if (body && body.message) message = body.message;
      } catch (_) {}
      const err = new Error(message);
      err.status = res.status;
      throw err;
    }
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  },

  async resolveDeviceLabel() {
    let label = 'Телефон';
    try {
      const cap = window.Capacitor;
      const dev = cap && cap.Plugins && cap.Plugins.Device;
      if (dev && dev.getInfo) {
        const info = await dev.getInfo();
        const man = (info.manufacturer || '').trim();
        const mod = (info.model || info.name || '').trim();
        if (man && mod && !mod.toLowerCase().includes(man.toLowerCase())) label = man + ' ' + mod;
        else if (mod) label = mod;
        else if (man) label = man;
      }
    } catch (_) {}
    if (label === 'Телефон') {
      const ua = navigator.userAgent || '';
      const and = ua.match(/Android[^;]*;\s*([^)]+)\)/);
      if (and && and[1]) label = and[1].trim().replace(/;.*$/, '');
      else if (/iPhone/.test(ua)) label = 'iPhone';
      else if (/iPad/.test(ua)) label = 'iPad';
    }
    this._deviceLabel = label;
    return label;
  },

  async login(email, password) {
    this.session = await this.json('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.persist();
    await this.ensureDevice();
    this.startPresence();
    this.startRelay();
  },

  async register(email, password) {
    this.session = await this.json('/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.persist();
    await this.ensureDevice();
    this.startPresence();
    this.startRelay();
  },

  async logout() {
    try { await this.json('/v1/auth/logout', { method: 'POST' }); } catch (_) {}
    this.clear();
  },

  async ensureDevice() {
    const name = await this.resolveDeviceLabel();
    if (this.device) {
      try {
        await this.json('/v1/devices/presence', {
          method: 'POST',
          body: JSON.stringify({ deviceId: this.device.deviceId, name, online: true, modules: [] })
        });
        return;
      } catch (err) {
        if (err.status !== 401) throw err;
      }
    }
    const cred = await this.json('/v1/devices', {
      method: 'POST',
      body: JSON.stringify({ name, hostVersion: 'mobile', protocolVersion: '1' })
    });
    this.device = cred;
    this.persist();
    await this.json('/v1/devices/presence', {
      method: 'POST',
      body: JSON.stringify({ deviceId: cred.deviceId, name, online: true, modules: [] })
    });
  },

  startPresence() {
    if (this._presenceTimer || !this.session) return;
    const beat = async () => {
      if (!this.device) return;
      try {
        await this.json('/v1/devices/presence', {
          method: 'POST',
          body: JSON.stringify({
            deviceId: this.device.deviceId,
            name: this._deviceLabel || 'Телефон',
            online: true,
            modules: []
          })
        });
      } catch (_) {}
    };
    beat();
    this._presenceTimer = setInterval(beat, 45000);
  },

  stopPresence() {
    if (this._presenceTimer) {
      clearInterval(this._presenceTimer);
      this._presenceTimer = null;
    }
  },

  async openIdb() {
    if (this._idb) return this._idb;
    if (!window.indexedDB) return null;
    this._idb = await new Promise((resolve, reject) => {
      const req = indexedDB.open('blobs-attachments', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this._idb;
  },

  async idbGet(id) {
    const db = await this.openIdb();
    if (!db) return null;
    return new Promise(resolve => {
      const tx = db.transaction('blobs', 'readonly');
      const req = tx.objectStore('blobs').get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  },

  async idbPut(id, blob) {
    const db = await this.openIdb();
    if (!db) return;
    return new Promise(resolve => {
      const tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  },

  async attachmentUrl(id) {
    if (this._shots.has(id)) return this._shots.get(id);
    let blob = await this.idbGet(id);
    if (!blob) {
      const res = await this.raw('/v1/attachments/' + encodeURIComponent(id));
      if (!res.ok) throw new Error('Фото не открылось');
      blob = await res.blob();
      await this.idbPut(id, blob);
    }
    const url = URL.createObjectURL(blob);
    this._shots.set(id, url);
    return url;
  },

  startRelay() {
    if (this._relayTimer || !this.device) return;
    const tick = async () => {
      if (!this.device) return;
      try {
        const envelopes = await this.json('/v1/relay');
        for (const envelope of envelopes || []) {
          let call;
          try {
            call = JSON.parse(envelope.body || '{}');
          } catch (_) {
            continue;
          }
          const callId = call.callId || call.CallId || envelope.id;
          const name = call.name || call.Name || '';
          const args = call.arguments || call.Arguments || '{}';
          const result = await this.executeRelayTool(name, args);
          await this.json('/v1/tools/result', {
            method: 'POST',
            body: JSON.stringify({ callId, result })
          });
        }
      } catch (_) {}
    };
    tick();
    this._relayTimer = setInterval(tick, 350);
  },

  stopRelay() {
    if (this._relayTimer) {
      clearInterval(this._relayTimer);
      this._relayTimer = null;
    }
  },

  async executeRelayTool(name, argsJson) {
    if (name === 'app_settings') {
      let root = {};
      try {
        root = JSON.parse(argsJson || '{}');
      } catch (_) {
        return 'Нужен объект с полями настройки.';
      }
      const changed = [];
      if (root.theme && window.setTheme) {
        window.setTheme(String(root.theme));
        changed.push('theme');
      }
      if (root.language) {
        try {
          localStorage.setItem('blobs.lang', root.language === 'en' ? 'en' : 'ru');
        } catch (_) {}
        changed.push('language');
      }
      return changed.length
        ? 'Сохранено на телефоне: ' + changed.join(', ') + '.'
        : 'Нечего менять на телефоне.';
    }
    return 'Инструмент «' + name + '» на телефоне недоступен.';
  },

  replica() { return this.json('/v1/replica?after=0'); },
  account() { return this.json('/v1/account'); },
  devices() { return this.json('/v1/devices'); },
  promptIndex() { return this.json('/v1/prompts/index'); },
  deleteIntegration(id) { return this.json('/v1/integrations/' + encodeURIComponent(id), { method: 'DELETE' }); },
  modules() { return this.json('/v1/modules'); },
  async installModule(id, deviceId) {
    const res = await this.raw('/v1/modules/install', {
      method: 'POST',
      body: JSON.stringify({ id: id, deviceId: deviceId })
    });
    const text = await res.text();
    let body = {};
    try { body = text ? JSON.parse(text) : {}; } catch (_) {}
    if (!res.ok) {
      const err = new Error((body && body.message) || 'Скачать модуль нельзя.');
      err.status = res.status;
      throw err;
    }
    return body;
  },
  saveRoom(room) { return this.json('/v1/rooms', { method: 'PUT', body: JSON.stringify(room) }); },
  saveBot(bot) { return this.json('/v1/bots', { method: 'PUT', body: JSON.stringify(bot) }); },
  vault() { return this.json('/v1/vault'); },
  saveVault(items) { return this.json('/v1/vault', { method: 'PUT', body: JSON.stringify({ items }) }); },
  skills() { return this.json('/v1/skills'); },
  saveSkill(skill) { return this.json('/v1/skills', { method: 'PUT', body: JSON.stringify(skill) }); },
  deleteSkill(name) { return this.json('/v1/skills/' + encodeURIComponent(name), { method: 'DELETE' }); },
  draftCharacter(body) { return this.json('/v1/character/draft', { method: 'POST', body: JSON.stringify(body) }); },
  saveTask(task) { return this.json('/v1/tasks', { method: 'PUT', body: JSON.stringify(task) }); },
  deleteTask(id) { return this.json('/v1/tasks/' + encodeURIComponent(id), { method: 'DELETE' }); },
  deleteMessage(id) { return this.json('/v1/messages/' + id, { method: 'DELETE' }); },
  pairStart() { return this.json('/v1/pair/start', { method: 'POST' }); },

  async send(roomId, text, files, opts) {
    const clientRequestId = (crypto.randomUUID && crypto.randomUUID().replace(/-/g, '')) || String(Date.now());
    const body = {
      text,
      clientRequestId,
      tools: [],
      files: files || [],
      userSkills: (opts && opts.userSkills) || []
    };
    if (opts && opts.replyToId) body.replyToId = opts.replyToId;
    if (opts && opts.forwardFromMessageId) body.forwardFromMessageId = opts.forwardFromMessageId;
    return this.json('/v1/rooms/' + encodeURIComponent(roomId) + '/send', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  async readRun(runId, onEvent) {
    const res = await this.raw('/v1/runs/' + encodeURIComponent(runId), { headers: { Accept: 'text/event-stream' } });
    if (!res.ok) {
      let message = 'Ход не найден.';
      try {
        const body = await res.json();
        if (body && body.message) message = body.message;
      } catch (_) {}
      throw new Error(message);
    }
    const hold = { buf: '' };
    const take = async chunk => {
      hold.buf += chunk;
      let cut;
      while ((cut = hold.buf.indexOf('\n\n')) >= 0) {
        const block = hold.buf.slice(0, cut);
        hold.buf = hold.buf.slice(cut + 2);
        const data = block.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n');
        if (!data) continue;
        await onEvent(JSON.parse(data));
      }
    };
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const decode = new TextDecoder();
      for (;;) {
        const step = await reader.read();
        if (step.value) await take(decode.decode(step.value, { stream: !step.done }));
        if (step.done) break;
      }
    } else {
      await take(await res.text());
    }
  },

  confirm(runId, id, allow) {
    return this.json('/v1/runs/' + encodeURIComponent(runId) + '/confirm', {
      method: 'POST',
      body: JSON.stringify({ id, allow })
    });
  },

  chooseDevice(runId, id, deviceId) {
    return this.json('/v1/runs/' + encodeURIComponent(runId) + '/device', {
      method: 'POST',
      body: JSON.stringify({ id, deviceId: deviceId || '' })
    });
  }
};

window.BlobsApi.restore();
if (window.BlobsApi.session && window.BlobsApi.device) {
  window.BlobsApi.startPresence();
  window.BlobsApi.startRelay();
}