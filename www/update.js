/* Проверка и установка версии телефона. Каталог версий отдаёт сервер. */
window.BlobsUpdate = {
  fallbackVersion: '1.1.24',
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

  async version() {
    if (this._version) return this._version;
    try {
      const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (app && app.getInfo) {
        const info = await app.getInfo();
        if (info && info.version) {
          this._version = String(info.version);
          return this._version;
        }
      }
    } catch (_) {}
    this._version = this.fallbackVersion;
    return this._version;
  },

  async check() {
    const platform = this.platform();
    const current = await this.version();
    if (!platform) {
      return { platform: '', current, latest: null, available: false, release: null, browser: true };
    }
    const info = await BlobsApi.json('/v1/mobile/latest?platform=' + encodeURIComponent(platform) + '&current=' + encodeURIComponent(current));
    this.offer = info && info.available && info.release ? info : null;
    return info;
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
    const label = done ? 'Подтвердите установку' : (known ? 'Скачивание ' + Math.round(ratio * 100) + '%' : 'Скачивание…');
    const banner = document.getElementById('updBanner');
    const bannerText = document.getElementById('updBannerText');
    if (banner) banner.hidden = false;
    if (bannerText) bannerText.textContent = label;
    this.paintBar(document.getElementById('updBannerBar'), ratio, !known && !done);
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
    const go = document.getElementById('updBannerGo');
    if (go) go.disabled = !done;
  },

  clearProgress() {
    const bannerBar = document.getElementById('updBannerBar');
    if (bannerBar) bannerBar.hidden = true;
    const extra = document.querySelector('#updInstall .upd-slot');
    if (extra) extra.remove();
    const go = document.getElementById('updBannerGo');
    if (go) go.disabled = false;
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
    this.showBanner(info.release.version);
  },

  showBanner(version) {
    const bar = document.getElementById('updBanner');
    const text = document.getElementById('updBannerText');
    if (!bar) return;
    if (text) text.textContent = 'Версия ' + version + '. Нажмите «Обновить».';
    bar.hidden = false;
  },

  hideBanner() {
    this.bannerClosed = true;
    const bar = document.getElementById('updBanner');
    if (bar) bar.hidden = true;
  },

  async bindSettings(view) {
    const cur = view.querySelector('#updCur');
    const info = view.querySelector('#updInfoText');
    const check = view.querySelector('#updCheck');
    const slot = view.querySelector('#updInstall');
    const foot = view.querySelector('#updFoot');
    const version = await this.version();
    if (!view.isConnected) return;
    if (cur) cur.textContent = version;
    if (foot) foot.textContent = 'Blobs для телефона ' + version;
    const paint = () => {
      if (!slot || !info) return;
      if (!this.platform()) {
        info.textContent = 'Обновление ставится в приложении на телефоне.';
        slot.innerHTML = '';
        return;
      }
      if (this.offer && this.offer.release) {
        info.textContent = 'Доступна версия ' + this.offer.release.version;
        slot.innerHTML = '<div style="height:10px"></div><button class="btn pri" id="updGo"><span class="lbl">Обновить</span><span class="spin"><i></i></span></button>';
        const go = slot.querySelector('#updGo');
        go.onclick = () => this.runInstall(go);
      } else {
        info.textContent = this._checked ? 'Установлена последняя версия' : 'Нажмите «Проверить обновление»';
        slot.innerHTML = '';
      }
    };
    paint();
    if (check) check.onclick = async () => {
      if (check._busy) return;
      if (window.setBusy) window.setBusy(check, true);
      try {
        const result = await this.check();
        this._checked = true;
        if (result && result.browser) info.textContent = 'Обновление ставится в приложении на телефоне.';
        else if (result && result.available && result.release) this.showBanner(result.release.version);
        paint();
      } catch (err) {
        if (window.toast) window.toast(err.message || 'Сервер не ответил', 'alert');
      } finally {
        if (window.setBusy) window.setBusy(check, false);
      }
    };
  },

  async runInstall(button) {
    const release = this.offer && this.offer.release;
    if (!release || (button && button._busy)) return;
    if (button && window.setBusy) window.setBusy(button, true);
    try {
      await this.install(release);
    } catch (err) {
      this.clearProgress();
      if (window.toast) window.toast(err.message || 'Не удалось обновить', 'alert');
    } finally {
      if (button && window.setBusy) window.setBusy(button, false);
    }
  }
};

document.addEventListener('click', event => {
  const go = event.target.closest && event.target.closest('#updBannerGo');
  const close = event.target.closest && event.target.closest('#updBannerX');
  if (close) {
    event.preventDefault();
    BlobsUpdate.hideBanner();
  } else if (go) {
    event.preventDefault();
    BlobsUpdate.runInstall(go);
  }
});
