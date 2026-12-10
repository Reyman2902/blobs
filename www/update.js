/* Проверка и установка версии телефона. Каталог версий отдаёт сервер. */
window.BlobsUpdate = {
  fallbackVersion: '1.0',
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

  async install(release) {
    if (!release || !release.url) throw new Error('Пакет обновления не найден.');
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.registerPlugin) {
      const plugin = this._plugin || (this._plugin = cap.registerPlugin('AppUpdate'));
      const platform = this.platform();
      if (platform === 'android') {
        await plugin.install({ url: release.url, sha256: release.sha256 || '' });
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
      if (window.toast) window.toast(err.message || 'Не удалось обновить', 'alert');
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
