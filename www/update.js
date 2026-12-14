/* Проверка и установка версии телефона. Каталог версий отдаёт сервер. */
window.BlobsUpdate = {
  fallbackVersion: '1.1.34',
  offer: null,
  bannerClosed: false,
  checking: false,
  installing: false,

  platform() {
    const cap = window.Capacitor;
    if (cap && cap.getPlatform) {
      const name = cap.getPlatform();
      if (name === 'android' || name === 'ios') return name;
    }
    return '';
  },

  within(promise, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const err = new Error('Сервер не ответил вовремя.');
        err.timeout = true;
        reject(err);
      }, ms);
      Promise.resolve(promise).then(
        value => { clearTimeout(timer); resolve(value); },
        err => { clearTimeout(timer); reject(err); }
      );
    });
  },

  async version() {
    if (this._version) return this._version;
    if (!this._versionTask) this._versionTask = this.readVersion();
    return this._versionTask;
  },

  async readVersion() {
    try {
      const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (app && app.getInfo) {
        const info = await this.within(app.getInfo(), 2000);
        if (info && info.version) {
          this._version = String(info.version);
          return this._version;
        }
      }
    } catch (_) {}
    this._version = this.fallbackVersion;
    return this._version;
  },

  explain(error) {
    if (!error) return '';
    if (error.timeout) return 'Сервер не ответил вовремя. Проверьте интернет и попробуйте ещё раз.';
    if (error.status) return error.message || ('Сервер ответил ошибкой ' + error.status + '.');
    return 'Не удалось связаться с сервером. Проверьте интернет и попробуйте ещё раз.';
  },

  describe(result) {
    if (!result) return 'Нажмите «Проверить обновление»';
    if (result.browser) return 'Это не приложение телефона, поэтому запрос на сервер не отправлен.';
    if (result.available && result.release) {
      const size = this.formatSize(result.release.size);
      return 'Доступна версия ' + result.release.version + (size ? ', ' + size : '') + '.';
    }
    if (!result.latest) return 'На сервере нет сборки для этой платформы.';
    return 'Новой версии нет. Установлена ' + (result.current || 'неизвестная') + ', на сервере ' + result.latest + '.';
  },

  formatSize(bytes) {
    const n = Number(bytes);
    if (!(n > 0)) return '';
    const mb = n / (1024 * 1024);
    const text = mb >= 10 ? String(Math.round(mb)) : mb.toFixed(1).replace('.', ',');
    return text + ' МБ';
  },

  formatDate(iso) {
    const d = new Date(iso || '');
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  },

  plural(n, one, few, many) {
    const m = n % 10, h = n % 100;
    return n + ' ' + (h > 10 && h < 20 ? many : m === 1 ? one : m > 1 && m < 5 ? few : many);
  },

  heroBlob() {
    const d = window.BlobEngine && BlobEngine.REF_D;
    if (!d) return '';
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(50 52) scale(.47) translate(-100 -74)"><path d="' + d + '" fill="#f4f4f6"/><g transform="translate(102 60) rotate(-10)"><ellipse cx="-15" cy="0" rx="5.5" ry="7.5" fill="#141416"/><ellipse cx="15" cy="0" rx="5.5" ry="7.5" fill="#141416"/></g></g></svg>';
  },

  esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  },

  async check() {
    const platform = this.platform();
    const current = await this.version();
    if (!platform) {
      return { platform: '', current, latest: null, available: false, release: null, browser: true };
    }
    return BlobsApi.json('/v1/mobile/latest?platform=' + encodeURIComponent(platform) + '&current=' + encodeURIComponent(current));
  },

  paintBar(root, ratio, indeterminate) {
    if (!root) return;
    root.hidden = false;
    const track = root.querySelector('.pbar');
    const fill = root.querySelector('i');
    if (track) track.classList.toggle('ind', !!indeterminate);
    if (fill) fill.style.setProperty('--p', indeterminate ? '0' : String(ratio));
  },

  setProgress(loaded, total, done) {
    const known = total > 0;
    const ratio = known ? Math.max(0, Math.min(1, loaded / total)) : 0;
    const label = done ? 'Подтвердите установку' : (known ? 'Загрузка… ' + Math.round(ratio * 100) + '%' : 'Загрузка…');
    const prog = document.getElementById('updProg');
    if (prog) {
      const fill = prog.querySelector('i');
      const text = prog.querySelector('span');
      if (fill) fill.style.width = (known ? Math.round(ratio * 100) : 0) + '%';
      if (text) text.textContent = done ? 'Устанавливаем…' : label;
    }
    const slot = document.getElementById('updInstall');
    if (slot) {
      let bar = slot.querySelector('.upd-slot');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'upd-slot';
        bar.innerHTML = '<div class="pbar"><i></i></div>';
        slot.appendChild(bar);
      }
      this.paintBar(bar, ratio, !known && !done);
    }
    const info = document.getElementById('updInfoText');
    if (info && this.platform()) info.textContent = label;
  },

  clearProgress() {
    const prog = document.getElementById('updProg');
    if (prog) {
      const fill = prog.querySelector('i');
      if (fill) fill.style.width = '0';
    }
    const foot = document.getElementById('updFootBar');
    if (foot) foot.classList.remove('dl');
    const extra = document.querySelector('#updInstall .upd-slot');
    if (extra) extra.remove();
  },

  async install(release) {
    if (!release || !release.url) throw new Error('Пакет обновления не найден.');
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.registerPlugin) {
      const plugin = this._plugin || (this._plugin = cap.registerPlugin('AppUpdate'));
      const platform = this.platform();
      if (platform === 'android') {
        const listener = await plugin.addListener('progress', event => {
          this.setProgress(Number(event.loaded) || 0, Number(event.total) || 0, false);
        });
        try {
          this.setProgress(0, 0, false);
          await plugin.install({ url: release.url, sha256: release.sha256 || '' });
          this.setProgress(1, 1, true);
        } finally {
          listener.remove();
        }
        return;
      }
      await plugin.install({ url: release.installUrl || release.url });
      return;
    }
    window.open(release.installUrl || release.url, '_blank');
  },

  async onLaunch() {
    if (this.bannerClosed) return;
    let info;
    try { info = await this.check(); }
    catch (_) { return; }
    if (!info || !info.available || !info.release) return;
    this.offer = info;
    this.openOffer(info);
  },

  pendingOf(info) {
    const list = info && Array.isArray(info.pending) && info.pending.length ? info.pending : (info && info.release ? [info.release] : []);
    return list.filter(item => item && item.version);
  },

  openOffer(info) {
    if (!info || !info.release) return;
    this.offer = info;
    const list = this.pendingOf(info);
    this._required = list.some(item => item.required) || !!info.release.required;
    const ov = document.getElementById('updOv');
    const sheet = document.getElementById('updSheet');
    const foot = document.getElementById('updFootBar');
    if (!ov || !sheet) return;
    if (foot) foot.classList.remove('dl');
    sheet.classList.remove('full');
    this.renderOffer(info, list);
    this.syncFull();
    ov.hidden = false;
    requestAnimationFrame(() => ov.classList.add('on'));
  },

  closeOffer(force) {
    if (this._required && !force) {
      this.shakeOffer();
      return;
    }
    this.bannerClosed = true;
    const ov = document.getElementById('updOv');
    if (!ov) return;
    ov.classList.remove('on');
    setTimeout(() => { if (ov && !ov.classList.contains('on')) ov.hidden = true; }, 420);
  },

  shakeOffer() {
    const sheet = document.getElementById('updSheet');
    if (sheet) sheet.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 320 });
  },

  setFull(full) {
    const sheet = document.getElementById('updSheet');
    if (sheet) sheet.classList.toggle('full', !!full);
    this.syncFull();
  },

  syncFull() {
    const sheet = document.getElementById('updSheet');
    const exp = document.getElementById('updExp');
    const more = document.getElementById('updMore');
    const close = document.getElementById('updX');
    const later = document.getElementById('updLater');
    const full = !!(sheet && sheet.classList.contains('full'));
    if (close) close.hidden = !!this._required;
    if (later) later.hidden = !!this._required;
    if (exp) {
      const svg = exp.querySelector('svg');
      if (svg) svg.innerHTML = full ? '<path d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7"/>' : '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>';
      exp.setAttribute('aria-label', full ? 'Свернуть' : 'Развернуть');
    }
    if (more) {
      const label = more.querySelector('span');
      if (label) label.textContent = full ? 'Свернуть' : 'Читать полностью';
      more.classList.toggle('up', full);
    }
  },

  renderOffer(info, list) {
    const scroll = document.getElementById('updScroll');
    if (!scroll) return;
    const newest = list[0];
    const skip = list.length;
    const current = info.current || this._version || this.fallbackVersion;
    const size = this.formatSize(info.release && info.release.size);
    const date = this.formatDate(newest.publishedAt);
    const face = this.heroBlob();
    const chev = '<svg class="ch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
    const tags = { n: 'Новое', u: 'Улучшено', f: 'Исправлено' };
    const itemsOf = entry => (entry.items || []).filter(item => item && tags[item.kind] && item.text);
    scroll.innerHTML = '<div class="upd-hero"><div class="bi">' + face + '</div><div>'
      + '<h1 id="updTitle">' + (this._required ? 'Нужно обновить Blobs' : 'Доступно обновление') + '</h1>'
      + '<div class="upd-vrow"><span>' + this.esc(current) + '</span><span class="arr">→</span><b>' + this.esc(newest.version) + '</b>'
      + (skip > 1 ? '<span class="upd-badge">+' + this.esc(this.plural(skip, 'версия', 'версии', 'версий')) + '</span>' : '')
      + '</div></div></div>'
      + '<div class="upd-info">'
      + (size ? '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/></svg>' + this.esc(size) + '</span>' : '')
      + (date ? '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>' + this.esc(date) + '</span>' : '')
      + '</div>'
      + (this._required ? '<div class="upd-mand"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg><span>Эта версия обязательна: без обновления приложение работать не будет.</span></div>' : '')
      + '<div class="upd-lbl">' + (skip > 1 ? 'ЧТО ИЗМЕНИЛОСЬ ПО ВЕРСИЯМ' : 'ЧТО ИЗМЕНИЛОСЬ') + '</div>'
      + list.map((entry, index) => {
        const notes = itemsOf(entry);
        const when = this.formatDate(entry.publishedAt);
        return '<section class="upd-ver' + (index === 0 ? ' open' : '') + '"><button type="button" class="upd-vh" aria-expanded="' + (index === 0) + '"><span class="vn">' + this.esc(entry.version) + '</span>'
          + (index === 0 && skip > 1 ? '<span class="cur">новая</span>' : '')
          + (when ? '<span class="vd">' + this.esc(when) + '</span>' : '')
          + chev + '</button><div class="upd-vb"><div><ul>'
          + notes.map(item => '<li><span class="upd-tag ' + item.kind + '">' + tags[item.kind] + '</span><span>' + this.esc(item.text) + '</span></li>').join('')
          + '</ul></div></div></section>';
      }).join('');
    scroll.scrollTop = 0;
  },

  bindSettings(view) {
    const cur = view.querySelector('#updCur');
    const info = view.querySelector('#updInfoText');
    const check = view.querySelector('#updCheck');
    const slot = view.querySelector('#updInstall');
    const foot = view.querySelector('#updFoot');
    const alive = el => !!(el && (el.isConnected || !view.isConnected));
    const showVersion = version => {
      if (!alive(cur)) return;
      cur.textContent = version;
      if (alive(foot)) foot.textContent = 'Blobs для телефона ' + version;
    };
    showVersion(this._version || this.fallbackVersion);
    this.version().then(showVersion);
    const paint = () => {
      if (!alive(slot) || !alive(info)) return;
      if (this._checking) {
        info.textContent = 'Проверяем…';
        return;
      }
      if (this._error) {
        info.textContent = this.explain(this._error);
        slot.innerHTML = '';
        return;
      }
      if (this.offer && this.offer.release) {
        info.textContent = this.describe(this.offer);
        slot.innerHTML = '<div style="height:10px"></div><button type="button" class="btn pri" id="updGo"><span class="lbl">Обновить</span><span class="spin"><i></i></span></button>';
        const go = slot.querySelector('#updGo');
        go.onclick = () => this.runInstall(go);
        return;
      }
      info.textContent = this._result ? this.describe(this._result) : 'Нажмите «Проверить обновление»';
      slot.innerHTML = '';
    };
    paint();
    if (check) check.onclick = async () => {
      if (check._busy) return;
      if (window.setBusy) window.setBusy(check, true);
      this._checking = true;
      this._error = null;
      paint();
      try {
        const result = await this.within(this.check(), 15000);
        this._result = result;
        if (result && result.available && result.release) this.offer = result;
        else this.offer = null;
      } catch (err) {
        this._error = err;
        this.offer = null;
      } finally {
        this._checking = false;
        if (window.setBusy) window.setBusy(check, false);
        paint();
      }
    };
  },

  async runInstall(button) {
    const release = this.offer && this.offer.release;
    if (!release || (button && button._busy)) return;
    const fromSheet = !!(button && button.id === 'updNow');
    const foot = document.getElementById('updFootBar');
    if (fromSheet && foot) {
      foot.classList.add('dl');
      const fill = document.querySelector('#updProg i');
      const text = document.querySelector('#updProg span');
      if (fill) fill.style.width = '0';
      if (text) text.textContent = 'Загрузка… 0%';
    } else if (button && window.setBusy) window.setBusy(button, true);
    try {
      await this.install(release);
    } catch (err) {
      this.clearProgress();
      if (window.toast) window.toast(err.message || 'Не удалось обновить', 'alert');
    } finally {
      if (!fromSheet && button && window.setBusy) window.setBusy(button, false);
    }
  }
};

document.getElementById('updLater').addEventListener('click', () => BlobsUpdate.closeOffer());
document.getElementById('updX').addEventListener('click', () => BlobsUpdate.closeOffer());
document.getElementById('updDim').addEventListener('click', () => BlobsUpdate.closeOffer());
document.getElementById('updExp').addEventListener('click', () => BlobsUpdate.setFull(!document.getElementById('updSheet').classList.contains('full')));
document.getElementById('updMore').addEventListener('click', () => BlobsUpdate.setFull(!document.getElementById('updSheet').classList.contains('full')));
document.getElementById('updNow').addEventListener('click', () => BlobsUpdate.runInstall(document.getElementById('updNow')));
document.getElementById('updScroll').addEventListener('click', event => {
  const head = event.target.closest('.upd-vh');
  if (!head) return;
  const section = head.parentElement;
  const wasOpen = section.classList.contains('open');
  const sheet = document.getElementById('updSheet');
  if (sheet && !sheet.classList.contains('full') && !wasOpen) BlobsUpdate.setFull(true);
  const open = section.classList.toggle('open');
  head.setAttribute('aria-expanded', open);
});

