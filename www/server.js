/* Клиент того же сервера, что и программа на компьютере. */
window.BlobsApi = {
  base: 'http://2.27.75.160',
  session: null,
  device: null,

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

  async login(email, password) {
    this.session = await this.json('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.persist();
  },

  async register(email, password) {
    this.session = await this.json('/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.persist();
  },

  async logout() {
    try { await this.json('/v1/auth/logout', { method: 'POST' }); } catch (_) {}
    this.clear();
  },

  async ensureDevice() {
    const name = 'Телефон';
    if (this.device) {
      const present = await this.raw('/v1/devices/presence', {
        method: 'POST',
        body: JSON.stringify({ deviceId: this.device.deviceId, name, online: true, modules: [] })
      });
      if (present.ok) return;
      if (present.status !== 401) {
        await this.json('/v1/devices/presence', {
          method: 'POST',
          body: JSON.stringify({ deviceId: this.device.deviceId, name, online: true, modules: [] })
        });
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

  replica() { return this.json('/v1/replica?after=0'); },
  account() { return this.json('/v1/account'); },
  devices() { return this.json('/v1/devices'); },
  saveRoom(room) { return this.json('/v1/rooms', { method: 'PUT', body: JSON.stringify(room) }); },
  saveBot(bot) { return this.json('/v1/bots', { method: 'PUT', body: JSON.stringify(bot) }); },
  draftCharacter(body) { return this.json('/v1/character/draft', { method: 'POST', body: JSON.stringify(body) }); },
  saveTask(task) { return this.json('/v1/tasks', { method: 'PUT', body: JSON.stringify(task) }); },
  deleteTask(id) { return this.json('/v1/tasks/' + encodeURIComponent(id), { method: 'DELETE' }); },
  deleteMessage(id) { return this.json('/v1/messages/' + id, { method: 'DELETE' }); },
  pairStart() { return this.json('/v1/pair/start', { method: 'POST' }); },

  async send(roomId, text) {
    const clientRequestId = (crypto.randomUUID && crypto.randomUUID().replace(/-/g, '')) || String(Date.now());
    return this.json('/v1/rooms/' + encodeURIComponent(roomId) + '/send', {
      method: 'POST',
      body: JSON.stringify({ text, clientRequestId, tools: [], files: [], userSkills: [] })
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
