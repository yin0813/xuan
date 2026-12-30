// ===== app_log & debug_console =====
const Log = {
  entries: [],
  currentFilter: 'all',
  errorCount: 0,
  warnCount: 0,
  infoCount: 0,
  isOpen: false,

  init() {
    this._hookGlobalErrors();
    this._bindConsoleUI();
    this.info('SYSTEM', '控制台调试器已就绪');
  },

  _format(level, tag, msg, data) {
    const now = new Date();
    const time = now.toTimeString().slice(0,8) + '.' + String(now.getMilliseconds()).padStart(3,'0');
    let dataStr = '';
    let stackStr = '';

    if (data instanceof Error) {
      stackStr = data.stack || '';
      dataStr = data.message;
    } else if (data !== undefined && data !== null) {
      try {
        dataStr = typeof data === 'object' ? JSON.stringify(data, null, 2) : String(data);
      } catch (e) {
        dataStr = String(data);
      }
    }

    const entry = { id: Date.now() + Math.random(), time, level, tag, msg, dataStr, stackStr };
    this.entries.push(entry);

    if (level === 'ERROR') this.errorCount++;
    else if (level === 'WARN') this.warnCount++;
    else this.infoCount++;

    this._updateBadge();
    this._appendLogDOM(entry);

    const origConsole = console.__orig_log || console.log;
    const origWarn = console.__orig_warn || console.warn;
    const origError = console.__orig_error || console.error;
    if (level === 'ERROR') (origError)(`[${tag}] ${msg}`, data || '');
    else if (level === 'WARN') (origWarn)(`[${tag}] ${msg}`, data || '');
    else (origConsole)(`[${tag}] ${msg}`, data || '');
  },

  info(tag, msg, data) { this._format('INFO', tag, msg, data); },
  warn(tag, msg, data) { this._format('WARN', tag, msg, data); },
  error(tag, msg, data) { this._format('ERROR', tag, msg, data); },
  perf(tag, msg, data) { this._format('PERF', tag, msg, data); },

  _updateBadge() {
    const badge = document.getElementById('debug-fab-badge');
    const fab = document.getElementById('debug-console-fab');
    if (!badge || !fab) return;

    if (this.errorCount > 0) {
      badge.textContent = this.errorCount > 99 ? '99+' : this.errorCount;
      badge.style.display = 'flex';
      fab.classList.add('has-error');
    } else {
      badge.style.display = 'none';
      fab.classList.remove('has-error');
    }

    const countAll = document.getElementById('count-all');
    const countError = document.getElementById('count-error');
    const countWarn = document.getElementById('count-warn');
    const countInfo = document.getElementById('count-info');
    if (countAll) countAll.textContent = this.entries.length;
    if (countError) countError.textContent = this.errorCount;
    if (countWarn) countWarn.textContent = this.warnCount;
    if (countInfo) countInfo.textContent = this.infoCount;
  },

  _appendLogDOM(entry) {
    const container = document.getElementById('console-logs-container');
    if (!container) return;

    const empty = container.querySelector('.console-empty');
    if (empty) empty.remove();

    if (this.currentFilter !== 'all' && entry.level !== this.currentFilter) {
      return;
    }

    const row = document.createElement('div');
    row.className = `console-log-row ${entry.level}`;
    row.innerHTML = `
      <div class="console-row-meta">
        <span>${entry.time}</span>
        <span class="console-tag">${entry.level}</span>
        <span class="console-tag">${entry.tag}</span>
      </div>
      <div class="console-msg">${this._escapeHTML(entry.msg)}</div>
      ${entry.dataStr ? `<div class="console-stack">${this._escapeHTML(entry.dataStr)}</div>` : ''}
      ${entry.stackStr ? `<div class="console-stack" style="color:#ef5350;">${this._escapeHTML(entry.stackStr)}</div>` : ''}
    `;
    container.appendChild(row);

    if (this.isOpen) {
      container.scrollTop = container.scrollHeight;
    }
  },

  _renderAllLogs() {
    const container = document.getElementById('console-logs-container');
    if (!container) return;
    container.innerHTML = '';

    const list = this.currentFilter === 'all'
      ? this.entries
      : this.entries.filter(e => e.level === this.currentFilter);

    if (list.length === 0) {
      container.innerHTML = '<div class="console-empty">暂无此分类日志</div>';
      return;
    }

    list.forEach(entry => {
      const row = document.createElement('div');
      row.className = `console-log-row ${entry.level}`;
      row.innerHTML = `
        <div class="console-row-meta">
          <span>${entry.time}</span>
          <span class="console-tag">${entry.level}</span>
          <span class="console-tag">${entry.tag}</span>
        </div>
        <div class="console-msg">${this._escapeHTML(entry.msg)}</div>
        ${entry.dataStr ? `<div class="console-stack">${this._escapeHTML(entry.dataStr)}</div>` : ''}
        ${entry.stackStr ? `<div class="console-stack" style="color:#ef5350;">${this._escapeHTML(entry.stackStr)}</div>` : ''}
      `;
      container.appendChild(row);
    });
    container.scrollTop = container.scrollHeight;
  },

  _escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  },

  open() {
    this.isOpen = true;
    const modal = document.getElementById('debug-console-modal');
    if (modal) modal.classList.remove('hidden');
    this._renderAllLogs();
  },

  close() {
    this.isOpen = false;
    const modal = document.getElementById('debug-console-modal');
    if (modal) modal.classList.add('hidden');
  },

  clear() {
    this.entries = [];
    this.errorCount = 0;
    this.warnCount = 0;
    this.infoCount = 0;
    this._updateBadge();
    const container = document.getElementById('console-logs-container');
    if (container) container.innerHTML = '<div class="console-empty">暂无日志记录</div>';
    Toast.show('日志已清空');
  },

  copyAll() {
    if (!this.entries.length) {
      Toast.show('无日志可复制');
      return;
    }
    const text = this.entries.map(e => {
      let line = `[${e.time}][${e.level}][${e.tag}] ${e.msg}`;
      if (e.dataStr) line += `\nDATA: ${e.dataStr}`;
      if (e.stackStr) line += `\nSTACK: ${e.stackStr}`;
      return line;
    }).join('\n-----------------------\n');

    navigator.clipboard?.writeText(text).then(() => {
      Toast.show('已复制全部日志');
    }).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      Toast.show('已复制全部日志');
    });
  },

  _hookGlobalErrors() {
    window.onerror = (msg, url, line, col, error) => {
      const file = url ? url.split('/').pop() : 'inline';
      this.error('UNCAUGHT', `${msg} (${file}:${line}:${col})`, error);
      return false;
    };

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      const msg = reason?.message || String(reason);
      this.error('PROMISE', `未处理的 Promise 异常: ${msg}`, reason);
    });

    console.__orig_log = console.log;
    console.__orig_warn = console.warn;
    console.__orig_error = console.error;

    console.error = (...args) => {
      this.error('CONSOLE', args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
      console.__orig_error(...args);
    };
    console.warn = (...args) => {
      this.warn('CONSOLE', args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
      console.__orig_warn(...args);
    };
  },

  _bindConsoleUI() {
    const fab = document.getElementById('debug-console-fab');
    const modal = document.getElementById('debug-console-modal');
    const closeBtn = document.getElementById('console-close-btn');
    const clearBtn = document.getElementById('console-clear-btn');
    const copyBtn = document.getElementById('console-copy-btn');

    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
    if (clearBtn) clearBtn.addEventListener('click', () => this.clear());
    if (copyBtn) copyBtn.addEventListener('click', () => this.copyAll());

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.close();
      });
    }

    document.querySelectorAll('.console-filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.console-filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.currentFilter = chip.dataset.filter;
        this._renderAllLogs();
      });
    });

    if (fab) {
      let isMoved = false;
      let startX, startY, fabX, fabY;

      const onStart = (e) => {
        isMoved = false;
        const pt = e.touches ? e.touches[0] : e;
        startX = pt.clientX;
        startY = pt.clientY;
        const rect = fab.getBoundingClientRect();
        fabX = rect.left;
        fabY = rect.top;
      };

      const onMove = (e) => {
        const pt = e.touches ? e.touches[0] : e;
        const dx = pt.clientX - startX;
        const dy = pt.clientY - startY;
        if (Math.hypot(dx, dy) > 5) {
          isMoved = true;
          const left = Math.max(8, Math.min(window.innerWidth - 52, fabX + dx));
          const top = Math.max(8, Math.min(window.innerHeight - 52, fabY + dy));
          fab.style.left = left + 'px';
          fab.style.top = top + 'px';
          fab.style.right = 'auto';
          fab.style.bottom = 'auto';
        }
      };

      const onEnd = () => {
        if (!isMoved) {
          this.open();
        }
      };

      fab.addEventListener('touchstart', onStart, { passive: true });
      fab.addEventListener('touchmove', onMove, { passive: true });
      fab.addEventListener('touchend', onEnd);

      fab.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        onStart(e);
        const mouseMove = (ev) => onMove(ev);
        const mouseUp = () => {
          window.removeEventListener('mousemove', mouseMove);
          window.removeEventListener('mouseup', mouseUp);
          onEnd();
        };
        window.addEventListener('mousemove', mouseMove);
        window.addEventListener('mouseup', mouseUp);
      });
    }
  }
};

// ===== db_core =====
const DB = {
  db: null,
  DB_NAME: 'fakephone',
  DB_VERSION: 2,
  STORES: ['characters', 'groups', 'messages', 'moments', 'memories', 'diaries', 'album', 'settings', 'worldbook'],

  open() {
    return new Promise((resolve, reject) => {
      const t0 = performance.now();
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        this.STORES.forEach(name => {
          if (!db.objectStoreNames.contains(name)) {
            const store = db.createObjectStore(name, {
              keyPath: 'id',
              autoIncrement: name !== 'settings'
            });
            if (name === 'messages') {
              store.createIndex('characterId', 'characterId', { unique: false });
              store.createIndex('timestamp', 'timestamp', { unique: false });
            }
            if (name === 'moments') {
              store.createIndex('timestamp', 'timestamp', { unique: false });
            }
            if (name === 'memories') {
              store.createIndex('characterId', 'characterId', { unique: false });
            }
            if (name === 'diaries') {
              store.createIndex('characterId', 'characterId', { unique: false });
            }
            Log.info('DB', `Object Store 已创建: ${name}`);
          }
        });
      };
      request.onsuccess = (e) => {
        this.db = e.target.result;
        const elapsed = (performance.now() - t0).toFixed(1);
        Log.info('DB', `IndexedDB 初始化成功 (${elapsed}ms)`, { stores: this.STORES });
        resolve(this.db);
      };
      request.onerror = (e) => {
        Log.error('DB', 'IndexedDB 初始化失败', e.target.error);
        reject(e.target.error);
      };
    });
  },

  _tx(storeName, mode = 'readonly') {
    const tx = this.db.transaction(storeName, mode);
    return tx.objectStore(storeName);
  },

  async get(storeName, id) {
    return new Promise((resolve, reject) => {
      const store = this._tx(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const store = this._tx(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async put(storeName, data) {
    return new Promise((resolve, reject) => {
      const store = this._tx(storeName, 'readwrite');
      const req = store.put(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async delete(storeName, id) {
    return new Promise((resolve, reject) => {
      const store = this._tx(storeName, 'readwrite');
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async getAllByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      const store = this._tx(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }
};

// ===== page_manager =====
const PageManager = {
  pages: {},
  stack: ['lockscreen'],
  currentPage: 'lockscreen',
  currentChatTab: 'messages',
  previousChatPage: null,

  init() {
    this.pages = {
      lockscreen: document.getElementById('page-lockscreen'),
      desktop: document.getElementById('page-desktop'),
      chat: document.getElementById('page-chat'),
      conversation: document.getElementById('page-conversation'),
      settings: document.getElementById('page-settings'),
      apiconfig: document.getElementById('page-apiconfig'),
      'character-create': document.getElementById('page-character-create'),
      'character-edit': document.getElementById('page-character-edit'),
      'character-manage': document.getElementById('page-character-manage'),
      'group-manage': document.getElementById('page-group-manage'),
      moments: document.getElementById('page-moments'),
      memories: document.getElementById('page-memories'),
      'memories-char': document.getElementById('page-memories-char'),
      diary: document.getElementById('page-diary'),
      'diary-char': document.getElementById('page-diary-char'),
      wallpaper: document.getElementById('page-wallpaper'),
      'prompt-editor': document.getElementById('page-prompt-editor'),
      'friend-settings': document.getElementById('page-friend-settings'),
      worldbook: document.getElementById('page-worldbook'),
      'worldbook-edit': document.getElementById('page-worldbook-edit')
    };
    this.currentPage = 'lockscreen';
    this.stack = ['lockscreen'];
    Log.info('PageManager', '页面管理器初始化', { pages: Object.keys(this.pages) });
  },

  async navigateTo(pageName, animation = 'slide-in-right') {
    if (this.currentPage === pageName) {
      Log.warn('PageManager', `已在目标页面: ${pageName}`);
      return;
    }
    const t0 = performance.now();
    const targetPage = this.pages[pageName];
    if (!targetPage) {
      Log.error('PageManager', `页面不存在: ${pageName}`);
      return;
    }

    const prevPage = this.currentPage ? this.pages[this.currentPage] : null;
    Log.info('PageManager', `页面切换: ${this.currentPage || 'none'} -> ${pageName} (${animation})`);

    if (prevPage && prevPage !== targetPage) {
      prevPage.classList.add('hidden', 'under');
      prevPage.classList.remove('active');
    }

    targetPage.classList.remove('hidden', 'under');
    targetPage.classList.add(animation);
    void targetPage.offsetWidth;
    targetPage.classList.add('active');

    this.stack.push(pageName);
    this.currentPage = pageName;

    const elapsed = (performance.now() - t0).toFixed(1);
    Log.perf('PageManager', `页面切换完成 (${elapsed}ms)`);
  },

  goBack() {
    if (this.stack.length <= 1) {
      Log.warn('PageManager', '无法返回，已到栈底');
      return;
    }
    const current = this.stack.pop();
    const target = this.stack[this.stack.length - 1];

    const currentPage = this.pages[current];
    const targetPage = this.pages[target];

    Log.info('PageManager', `返回: ${current} -> ${target}`);

    currentPage.classList.add('hidden');
    currentPage.classList.remove('active');

    targetPage.classList.remove('hidden', 'under');
    targetPage.classList.add('active');
    targetPage.scrollTop = 0;

    this.currentPage = target;
  },

  setPreviousChatPage(pageName) {
    this.previousChatPage = pageName;
  }
};

/* ===== 锁屏模块 ===== */
const LockScreen = {
  clockTimer: null,
  isDragging: false,
  startY: 0,
  currentDeltaY: 0,
  startTime: 0,
  isUnlocked: false,

  init() {
    this.startClock();
    this.bindUnlockGestures();
    this.renderNotifications();
    Log.info('LockScreen', '锁屏模块初始化完成');
  },

  startClock() {
    const update = () => {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const timeStr = `${hours}:${minutes}`;

      const lsTime = document.getElementById('ls-time');
      const lsTimeBig = document.getElementById('ls-time-big');
      if (lsTime) lsTime.textContent = timeStr;
      if (lsTimeBig) lsTimeBig.textContent = timeStr;

      const dtTime = document.getElementById('dt-time');
      if (dtTime) dtTime.textContent = timeStr;

      const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const month = now.getMonth() + 1;
      const day = now.getDate();
      const weekDay = weekDays[now.getDay()];
      const dateStr = `${month}月${day}日 ${weekDay}`;
      const lsDate = document.getElementById('ls-date');
      if (lsDate) lsDate.textContent = dateStr;
    };
    update();
    this.clockTimer = setInterval(update, 1000);
  },

  async renderNotifications() {
    const container = document.getElementById('ls-notifications');
    if (!container) return;
    try {
      const messages = await DB.getAll('messages');
      const characters = await DB.getAll('characters');
      if (characters.length === 0) {
        container.innerHTML = '<div class="empty-state">暂无通知</div>';
        return;
      }
      const latestByChar = {};
      messages.forEach(msg => {
        if (msg.role === 'assistant' && msg.characterId) {
          if (!latestByChar[msg.characterId] || msg.timestamp > latestByChar[msg.characterId].timestamp) {
            latestByChar[msg.characterId] = msg;
          }
        }
      });
      const items = characters.filter(c => latestByChar[c.id]);
      if (items.length === 0) {
        container.innerHTML = '<div class="empty-state">暂无通知</div>';
        return;
      }
      container.innerHTML = items.slice(0, 3).map(c => {
        const msg = latestByChar[c.id];
        const avatarHTML = c.avatarBlob
          ? `<img src="${URL.createObjectURL(c.avatarBlob)}" alt="">`
          : '';
        const preview = msg.type === 'image' ? '[图片]' : (msg.content || '').slice(0, 20);
        return `
          <div class="ls-notification-item">
            <div class="ls-notif-avatar">${avatarHTML}</div>
            <div class="ls-notif-info">
              <div class="ls-notif-name">${c.name || '未知'}</div>
              <div class="ls-notif-preview">${preview}</div>
            </div>
          </div>`;
      }).join('');
    } catch (err) {
      Log.error('LockScreen', '通知预览渲染失败', err);
      container.innerHTML = '<div class="empty-state">暂无通知</div>';
    }
  },

  unlock() {
    if (this.isUnlocked) return;
    this.isUnlocked = true;

    const pageLock = document.getElementById('page-lockscreen');
    const pageDesk = document.getElementById('page-desktop');

    Log.info('LockScreen', '触发解锁');

    pageDesk.classList.remove('hidden');
    pageDesk.classList.add('active');

    pageLock.classList.add('slide-out-up', 'hidden-anim');
    pageLock.classList.remove('active');

    const content = pageLock.querySelector('.lockscreen-content');
    if (content) {
      content.style.transform = '';
      content.style.opacity = '';
    }

    setTimeout(() => {
      pageLock.classList.add('hidden');
      pageLock.classList.remove('slide-out-up', 'hidden-anim');
      PageManager.currentPage = 'desktop';
      PageManager.stack = ['lockscreen', 'desktop'];
      Log.info('LockScreen', '解锁完成，进入桌面');
    }, 360);
  },

  bindUnlockGestures() {
    const page = document.getElementById('page-lockscreen');
    const hintBtn = document.getElementById('ls-hint-btn');
    if (!page) return;

    if (hintBtn) {
      hintBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.unlock();
      });
    }

    page.addEventListener('dblclick', () => this.unlock());

    page.addEventListener('wheel', (e) => {
      if (e.deltaY < -15 || e.deltaY > 30) {
        this.unlock();
      }
    }, { passive: true });

    const onStart = (clientY) => {
      if (this.isUnlocked) return;
      this.isDragging = true;
      this.startY = clientY;
      this.currentDeltaY = 0;
      this.startTime = performance.now();
    };

    const onMove = (clientY) => {
      if (!this.isDragging || this.isUnlocked) return;
      const deltaY = this.startY - clientY;
      if (deltaY > 0) {
        this.currentDeltaY = deltaY;
        const content = page.querySelector('.lockscreen-content');
        if (content) {
          const offset = Math.min(deltaY * 0.45, 180);
          content.style.transform = `translateY(-${offset}px)`;
          content.style.opacity = Math.max(0.1, 1 - deltaY / 320);
        }
      }
    };

    const onEnd = () => {
      if (!this.isDragging || this.isUnlocked) return;
      this.isDragging = false;
      const elapsed = performance.now() - this.startTime;
      const velocity = this.currentDeltaY / Math.max(1, elapsed);

      if (this.currentDeltaY > 50 || (velocity > 0.3 && this.currentDeltaY > 25)) {
        this.unlock();
      } else {
        const content = page.querySelector('.lockscreen-content');
        if (content) {
          content.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
          content.style.transform = '';
          content.style.opacity = '';
          setTimeout(() => {
            content.style.transition = '';
          }, 200);
        }
      }
      this.currentDeltaY = 0;
    };

    page.addEventListener('touchstart', (e) => onStart(e.touches[0].clientY), { passive: true });
    page.addEventListener('touchmove', (e) => onMove(e.touches[0].clientY), { passive: true });
    page.addEventListener('touchend', onEnd);
    page.addEventListener('touchcancel', onEnd);

    page.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      onStart(e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.isDragging) onMove(e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (this.isDragging) onEnd();
    });

    Log.info('LockScreen', '解锁交互已就绪');
  },

  destroy() {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }
};

/* ===== 桌面模块 ===== */
const Desktop = {
  weatherData: null,

  init() {
    this.loadWeather();
    this.loadAlbum();
    Log.info('Desktop', '桌面模块初始化');
  },

  async loadWeather() {
    const widget = document.getElementById('weather-widget');
    if (!widget) return;
    widget.innerHTML = '<div class="weather-placeholder">天气加载中...</div>';

    try {
      const position = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('浏览器不支持定位'));
          return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 10000,
          maximumAge: 600000
        });
      });

      const { latitude, longitude } = position.coords;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=auto`;
      const resp = await fetch(url);
      const data = await resp.json();

      if (!data.current) throw new Error('天气数据异常');

      this.weatherData = data.current;
      this.renderWeather(data.current, data.current_units);
    } catch (err) {
      widget.innerHTML = `<div class="weather-placeholder">天气不可用</div>`;
    }
  },

  renderWeather(current, units) {
    const widget = document.getElementById('weather-widget');
    if (!widget) return;
    const temp = Math.round(current.temperature_2m);
    const tempUnit = units?.temperature_2m || '°C';
    const weatherDesc = this.getWeatherDesc(current.weather_code);
    const weatherIcon = this.getWeatherIcon(current.weather_code);

    widget.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <svg class="icon icon-lg" viewBox="0 0 24 24" style="width:40px;height:40px;color:#1a1a1a;">
          ${weatherIcon}
        </svg>
        <div style="flex:1;">
          <div style="font-size:28px;font-weight:300;color:var(--text-primary);">${temp}${tempUnit}</div>
          <div style="font-size:13px;color:var(--text-secondary);">${weatherDesc} · 湿度${current.relative_humidity_2m}% · 风速${current.wind_speed_10m}km/h</div>
        </div>
      </div>`;
  },

  getWeatherDesc(code) {
    const map = { 0:'晴', 1:'少云', 2:'多云', 3:'阴', 45:'雾', 48:'霜雾', 51:'小雨', 53:'中雨', 55:'大雨', 61:'小雨', 63:'中雨', 65:'大雨', 71:'小雪', 73:'中雪', 75:'大雪', 80:'阵雨', 81:'阵雨', 82:'暴雨', 95:'雷暴', 96:'雷暴冰雹', 99:'雷暴冰雹' };
    return map[code] || '未知';
  },

  getWeatherIcon(code) {
    if (code === 0 || code <= 3) return '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    if (code === 45 || code === 48) return '<line x1="2" y1="12" x2="22" y2="12"/><line x1="4" y1="12" x2="6" y2="18"/><line x1="8" y1="12" x2="8" y2="20"/><line x1="12" y1="12" x2="10" y2="19"/><line x1="16" y1="12" x2="16" y2="20"/><line x1="20" y1="12" x2="20" y2="17"/>';
    if ([51,53,55,61,63,65,80,81,82].includes(code)) return '<path d="M8 18c-1.1 0-2-.9-2-2 0-1.5 1.5-2.7 3-3.5.5-1.5 2-2.5 3.5-2.5 2 0 3.5 1.5 3.5 3.5 1.5.3 3 1.5 3 3.3 0 1-.8 1.8-1.8 1.8H8z"/><line x1="8" y1="21" x2="8" y2="23"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="16" y1="21" x2="16" y2="23"/>';
    return '<circle cx="12" cy="12" r="5"/>';
  },

  async loadAlbum() {
    const widget = document.getElementById('album-widget');
    if (!widget) return;
    try {
      const photos = await DB.getAll('album');
      if (photos.length === 0) {
        widget.innerHTML = '<div class="album-placeholder">相册为空</div>';
        return;
      }
      const urls = photos.map(p => URL.createObjectURL(p.imageBlob));
      widget.innerHTML = `
        <div style="display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;" class="album-scroll">
          ${urls.map(url => `
            <div style="flex-shrink:0;width:100px;height:100px;border-radius:8px;overflow:hidden;border:1px solid var(--border);">
              <img src="${url}" style="width:100%;height:100%;object-fit:cover;" alt="">
            </div>`).join('')}
        </div>`;
    } catch (err) {
      widget.innerHTML = '<div class="album-placeholder">相册加载失败</div>';
    }
  }
};

/* ===== 角色管理模块 ===== */
const CharacterManager = {
  editingId: null,
  tempAvatarBlob: null,

  async renderCreateForm() {
    const container = document.getElementById('character-create-form');
    if (!container) return;
    const groups = await DB.getAll('groups');
    container.innerHTML = this._buildFormHTML(groups, null);
    this._bindFormEvents(container, 'create');
  },

  async renderEditForm(charId) {
    const container = document.getElementById('character-edit-form');
    if (!container) return;
    const char = await DB.get('characters', charId);
    if (!char) { Toast.show('角色不存在'); return; }
    const groups = await DB.getAll('groups');
    this.editingId = charId;
    this.tempAvatarBlob = char.avatarBlob || null;
    container.innerHTML = this._buildFormHTML(groups, char);
    this._bindFormEvents(container, 'edit');
  },

  async renderManageList() {
    const container = document.getElementById('char-manage-list');
    if (!container) return;
    const chars = await DB.getAll('characters');
    if (chars.length === 0) {
      container.innerHTML = '<div class="empty-state" style="padding:60px 0;">还没有角色</div>';
      return;
    }
    container.innerHTML = chars.map(c => `
      <div class="char-manage-item">
        <div class="char-manage-avatar">
          ${c.avatarBlob ? `<img src="${URL.createObjectURL(c.avatarBlob)}" alt="">` : ''}
        </div>
        <div class="char-manage-info">
          <div class="char-manage-name">${c.name || '未命名'}</div>
          <div class="char-manage-detail">${c.gender || ''} · ${c.age || ''} · ${c.relationship || ''}</div>
        </div>
        <div class="char-manage-actions">
          <button class="char-manage-btn edit" data-edit="${c.id}">编辑</button>
          <button class="char-manage-btn delete" data-delete="${c.id}">删除</button>
        </div>
      </div>`).join('');

    container.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.edit);
        PageManager.navigateTo('character-edit');
        this.renderEditForm(id);
      });
    });
    container.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.delete);
        if (confirm('确定删除此角色？相关聊天记录也将被删除。')) {
          await DB.delete('characters', id);
          const messages = await DB.getAllByIndex('messages', 'characterId', id);
          for (const m of messages) await DB.delete('messages', m.id);
          Toast.show('角色已删除');
          this.renderManageList();
        }
      });
    });
  },

  _buildFormHTML(groups, existing) {
    const selectedGroupIds = existing?.groupIds || [];
    const ocean = existing?.ocean || { O:5, C:5, E:5, A:5, N:5 };
    const oceanDefs = [
      { key:'O', label:'开放性', low:'保守', high:'开放' },
      { key:'C', label:'尽责性', low:'随性', high:'严谨' },
      { key:'E', label:'外向性', low:'内向', high:'外向' },
      { key:'A', label:'宜人性', low:'理性', high:'温暖' },
      { key:'N', label:'神经质', low:'稳定', high:'敏感' }
    ];
    return `
      <div class="form-group">
        <div class="form-label">头像</div>
        <div class="form-avatar-upload">
          <div class="form-avatar-preview" id="form-avatar-preview">
            ${existing?.avatarBlob ? `<img src="${URL.createObjectURL(existing.avatarBlob)}" alt="">` : '<span class="form-avatar-placeholder">无</span>'}
          </div>
          <button class="form-avatar-btn" id="form-avatar-btn">选择图片</button>
          <input type="file" accept="image/*" id="form-avatar-input" style="display:none">
        </div>
      </div>
      <div class="form-group">
        <div class="form-label">名称</div>
        <input class="form-input" id="form-name" value="${existing?.name || ''}" placeholder="角色名称">
      </div>
      <div class="form-group" style="display:flex;gap:12px;">
        <div style="flex:1">
          <div class="form-label">性别</div>
          <select class="form-select" id="form-gender">
            <option value="">请选择</option>
            <option value="男" ${existing?.gender==='男'?'selected':''}>男</option>
            <option value="女" ${existing?.gender==='女'?'selected':''}>女</option>
            <option value="其他" ${existing?.gender==='其他'?'selected':''}>其他</option>
          </select>
        </div>
        <div style="flex:1">
          <div class="form-label">年龄</div>
          <input class="form-input" id="form-age" value="${existing?.age || ''}" placeholder="年龄">
        </div>
      </div>
      <div class="form-group">
        <div class="form-label">性格描述</div>
        <textarea class="form-textarea" id="form-personality" placeholder="详细描述角色的性格特质...">${existing?.personality || ''}</textarea>
      </div>
      <div class="form-group">
        <div class="form-label">性格五维（OCEAN）</div>
        <div class="ocean-group">
          ${oceanDefs.map(d => `
            <div class="ocean-item">
              <span class="ocean-label">${d.label}</span>
              <div style="flex:1;">
                <div class="ocean-pair"><span>${d.low}</span><span>${d.high}</span></div>
                <input type="range" class="ocean-slider" data-ocean="${d.key}" min="1" max="10" value="${ocean[d.key]}">
              </div>
              <span class="ocean-value ocean-val-${d.key}">${ocean[d.key]}</span>
            </div>`).join('')}
        </div>
      </div>
      <div class="form-group">
        <div class="form-label">背景故事</div>
        <textarea class="form-textarea" id="form-backstory" placeholder="角色的身世和经历...">${existing?.backstory || ''}</textarea>
      </div>
      <div class="form-group">
        <div class="form-label">说话风格</div>
        <textarea class="form-textarea" id="form-speech" placeholder="语气、口头禅、用词习惯...">${existing?.speechStyle || ''}</textarea>
      </div>
      <div class="form-group">
        <div class="form-label">与用户的关系</div>
        <input class="form-input" id="form-relationship" value="${existing?.relationship || ''}" placeholder="如：朋友、恋人、家人...">
      </div>
      <div class="form-group">
        <div class="form-label">其他设定</div>
        <textarea class="form-textarea" id="form-notes" placeholder="补充设定...">${existing?.notes || ''}</textarea>
      </div>
      ${groups.length > 0 ? `
      <div class="form-group">
        <div class="form-label">分组</div>
        <div class="group-chips" id="form-group-chips">
          ${groups.map(g => `
            <span class="group-chip-select ${selectedGroupIds.includes(g.id)?'selected':''}" data-gid="${g.id}">${g.name}</span>
          `).join('')}
        </div>
      </div>` : ''}
      <button class="form-btn" id="form-save-btn">${existing ? '保存修改' : '创建角色'}</button>
    `;
  },

  _bindFormEvents(container, mode) {
    const avatarInput = container.querySelector('#form-avatar-input');
    const avatarBtn = container.querySelector('#form-avatar-btn');
    const avatarPreview = container.querySelector('#form-avatar-preview');
    if (avatarBtn && avatarInput) {
      avatarBtn.addEventListener('click', () => avatarInput.click());
      avatarInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            avatarPreview.innerHTML = `<img src="${ev.target.result}" alt="">`;
          };
          reader.readAsDataURL(file);
          file.arrayBuffer().then(buf => {
            this.tempAvatarBlob = new Blob([buf], { type: file.type });
          });
        }
      });
    }
    container.querySelectorAll('.ocean-slider').forEach(slider => {
      const key = slider.dataset.ocean;
      const valEl = container.querySelector(`.ocean-val-${key}`);
      slider.addEventListener('input', () => {
        if (valEl) valEl.textContent = slider.value;
      });
    });
    container.querySelectorAll('.group-chip-select').forEach(chip => {
      chip.addEventListener('click', () => chip.classList.toggle('selected'));
    });
    const saveBtn = container.querySelector('#form-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const getVal = (id) => container.querySelector(`#${id}`)?.value || '';
        const ocean = {};
        container.querySelectorAll('.ocean-slider').forEach(s => ocean[s.dataset.ocean] = Number(s.value));
        const selectedGids = [];
        container.querySelectorAll('.group-chip-select.selected').forEach(c => selectedGids.push(Number(c.dataset.gid)));

        const charData = {
          name: getVal('form-name'),
          avatarBlob: this.tempAvatarBlob,
          gender: getVal('form-gender'),
          age: getVal('form-age'),
          personality: getVal('form-personality'),
          ocean,
          backstory: getVal('form-backstory'),
          speechStyle: getVal('form-speech'),
          relationship: getVal('form-relationship'),
          notes: getVal('form-notes'),
          groupIds: selectedGids
        };

        if (!charData.name) { Toast.show('请输入角色名称'); return; }

        if (mode === 'edit' && this.editingId) {
          charData.id = this.editingId;
          await DB.put('characters', charData);
          Toast.show('角色已更新');
          PageManager.goBack();
          this.renderManageList();
        } else {
          const id = await DB.put('characters', charData);
          Toast.show('角色创建成功');
          PageManager.goBack();
          Chat.renderMessageList();
        }
      });
    }
  }
};

/* ===== 设置模块 ===== */
const Settings = {
  init() {
    this.renderSettingsList();
    this.renderAPIConfig();
    this.renderGroupManage();
  },

  renderSettingsList() {
    const container = document.getElementById('settings-list');
    if (!container) return;
    container.innerHTML = `
      <div class="settings-section-title">系统与调试</div>
      <div class="settings-item" data-nav="apiconfig">AI API 配置<span class="settings-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
      <div class="settings-item" data-nav="open-console">打开报错控制台<span class="settings-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
      <div class="settings-section-title">个性化</div>
      <div class="settings-item" data-nav="wallpaper">壁纸设置<span class="settings-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
      <div class="settings-section-title">数据</div>
      <div class="settings-item" data-nav="export">导出数据<span class="settings-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
      <div class="settings-item" data-nav="import">导入数据<span class="settings-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
    `;
    container.querySelectorAll('.settings-item').forEach(item => {
      item.addEventListener('click', () => {
        const nav = item.dataset.nav;
        if (nav === 'apiconfig') PageManager.navigateTo('apiconfig');
        else if (nav === 'open-console') Log.open();
        else if (nav === 'character-manage') { PageManager.navigateTo('character-manage'); CharacterManager.renderManageList(); }
        else if (nav === 'group-manage') PageManager.navigateTo('group-manage');
        else if (nav === 'export') DataIO.exportData();
        else if (nav === 'import') DataIO.importData();
        else if (nav === 'wallpaper') { PageManager.navigateTo('wallpaper'); Settings.renderWallpaper(); }
      });
    });
  },

  async renderAPIConfig() {
    const container = document.getElementById('apiconfig-form');
    if (!container) return;
    const settings = await DB.get('settings', 'app_settings');
    container.innerHTML = `
      <div class="form-group">
        <div class="form-label">API Endpoint（完整 Chat Completions URL）</div>
        <input class="form-input" id="api-endpoint" value="${settings?.apiEndpoint || ''}" placeholder="https://api.openai.com/v1/chat/completions">
      </div>
      <div class="form-group">
        <div class="form-label">API Key</div>
        <input class="form-input" id="api-key" value="${settings?.apiKey || ''}" type="password" placeholder="sk-...">
      </div>
      <div class="form-group">
        <div class="form-label">模型</div>
        <div style="margin-bottom:8px;">
          <input class="form-input" id="api-model" value="${settings?.apiModel || ''}" placeholder="手动输入模型名，如 gpt-4o">
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <select class="form-select" id="api-model-select" style="flex:1;">
            <option value="">选择模型</option>
          </select>
          <span id="api-fetch-models" onclick="Settings.fetchModels()" style="padding:10px 14px;background:#1a1a1a;color:#fff;border-radius:6px;font-size:14px;cursor:pointer;white-space:nowrap;">拉取模型</span>
        </div>
        <div style="margin-top:4px;font-size:12px;color:var(--text-tertiary);" id="api-model-status"></div>
      </div>
      <button class="form-btn" onclick="Settings.saveAPIConfig()">保存配置</button>
    `;
    if (settings?.cachedModels?.length) {
      const selectEl = document.getElementById('api-model-select');
      if (selectEl) {
        selectEl.innerHTML = settings.cachedModels.map(id => `<option value="${id}">${id}</option>`).join('');
        selectEl.onchange = () => {
          const input = document.getElementById('api-model');
          if (input && selectEl.value) input.value = selectEl.value;
        };
      }
    }
  },

  async saveAPIConfig() {
    const endpoint = document.getElementById('api-endpoint')?.value?.trim() || '';
    const key = document.getElementById('api-key')?.value?.trim() || '';
    const model = document.getElementById('api-model')?.value?.trim() || '';
    const existing = await DB.get('settings', 'app_settings') || { id: 'app_settings' };
    existing.apiEndpoint = endpoint;
    existing.apiKey = key;
    existing.apiModel = model;
    await DB.put('settings', existing);
    Toast.show('API 配置已保存');
  },

  async renderWallpaper() {
    const container = document.getElementById('wallpaper-form');
    const settings = await DB.get('settings', 'app_settings');
    const currentWall = settings?.wallpaper || '';
    container.innerHTML = `
      <div class="form-item">
        <label>选择壁纸</label>
        <input type="file" id="wallpaper-input" accept="image/*">
        <div id="wallpaper-preview" style="margin-top:12px;">
          ${currentWall ? `<img src="${currentWall}" style="max-width:100%;border-radius:8px;">` : '<span style="color:var(--text-tertiary);">暂未设置壁纸</span>'}
        </div>
      </div>
      <button class="form-btn" onclick="Settings.saveWallpaper()" style="margin-top:12px;">应用壁纸</button>
      ${currentWall ? `<button class="form-btn" onclick="Settings.resetWallpaper()" style="background:var(--bg-secondary);color:var(--text-danger);margin-top:8px;">恢复默认</button>` : ''}
    `;
    document.getElementById('wallpaper-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById('wallpaper-preview').innerHTML = `<img src="${reader.result}" style="max-width:100%;border-radius:8px;">`;
      };
      reader.readAsDataURL(file);
    });
  },

  async saveWallpaper() {
    const file = document.getElementById('wallpaper-input').files[0];
    if (!file) { Toast.show('请选择图片'); return; }
    const dataUrl = await new Promise(r => { const reader = new FileReader(); reader.onload = () => r(reader.result); reader.readAsDataURL(file); });
    const settings = await DB.get('settings', 'app_settings') || { id: 'app_settings' };
    settings.wallpaper = dataUrl;
    await DB.put('settings', settings);
    this.applyWallpaper(dataUrl);
    this.renderWallpaper();
    Toast.show('壁纸已应用');
  },

  async resetWallpaper() {
    const settings = await DB.get('settings', 'app_settings') || { id: 'app_settings' };
    settings.wallpaper = '';
    await DB.put('settings', settings);
    this.applyWallpaper('');
    this.renderWallpaper();
    Toast.show('已恢复默认壁纸');
  },

  applyWallpaper(dataUrl) {
    const style = dataUrl ? `url(${dataUrl}) center/cover no-repeat` : '';
    document.getElementById('page-lockscreen').style.background = style || '#fff';
    document.getElementById('page-desktop').style.background = style || '#f5f5f5';
  },

  async fetchModels() {
    const statusEl = document.getElementById('api-model-status');
    const selectEl = document.getElementById('api-model-select');
    const endpoint = document.getElementById('api-endpoint')?.value?.trim() || '';
    const key = document.getElementById('api-key')?.value?.trim() || '';

    if (!endpoint || !key) {
      if (statusEl) { statusEl.textContent = '请先填写 Endpoint 和 Key'; statusEl.style.color = '#ef4444'; }
      return;
    }

    const baseUrl = endpoint.replace(/\/chat\/completions\/?$/, '').replace(/\/$/, '');
    const finalBaseUrl = (window.location.protocol === 'https:' && baseUrl.startsWith('http://'))
      ? baseUrl.replace('http://', 'https://')
      : baseUrl;
    const modelsUrl = `${finalBaseUrl}/models`;
    if (statusEl) { statusEl.textContent = '正在拉取...'; statusEl.style.color = 'var(--text-tertiary)'; }

    try {
      let resp = await fetch(modelsUrl, { headers: { 'Authorization': `Bearer ${key}` } });
      if (!resp.ok) {
        const v1Url = `${baseUrl}/v1/models`;
        resp = await fetch(v1Url, { headers: { 'Authorization': `Bearer ${key}` } });
        if (!resp.ok) throw new Error('/models 和 /v1/models 均失败');
      }
      const data = await resp.json();
      this._populateModels(data, selectEl, statusEl);
    } catch (err) {
      const msg = err.name === 'TypeError' ? `网络请求失败（CORS 或网络问题）` : err.message;
      if (statusEl) { statusEl.textContent = `拉取失败: ${msg}`; statusEl.style.color = '#ef4444'; }
    }
  },

  _populateModels(data, selectEl, statusEl) {
    const models = data.data || data;
    if (!Array.isArray(models) || models.length === 0) {
      if (statusEl) { statusEl.textContent = '未找到可用模型'; statusEl.style.color = '#ef4444'; }
      return;
    }
    const chatModels = models.filter(m =>
      m.id && !m.id.includes('embedding') && !m.id.includes('moderation') &&
      !m.id.includes('tts') && !m.id.includes('whisper') && !m.id.includes('dall-e')
    );
    const list = chatModels.length > 0 ? chatModels : models;
    if (selectEl) {
      selectEl.innerHTML = list.map(m => `<option value="${m.id}">${m.id}</option>`).join('');
      selectEl.onchange = () => {
        const input = document.getElementById('api-model');
        if (input && selectEl.value) input.value = selectEl.value;
      };
    }
    if (statusEl) { statusEl.textContent = `找到 ${list.length} 个模型`; statusEl.style.color = '#22c55e'; }
    DB.get('settings', 'app_settings').then(existing => {
      const s = existing || { id: 'app_settings' };
      s.cachedModels = list.map(m => m.id);
      DB.put('settings', s);
    });
  },

  async renderGroupManage() {
    const container = document.getElementById('group-manage-form');
    if (!container) return;
    const groups = await DB.getAll('groups');
    container.innerHTML = `
      <div style="display:flex;gap:8px;margin-bottom:16px;">
        <input class="form-input" id="group-name-input" placeholder="新建分组名称" style="flex:1;">
        <button class="form-btn-secondary" id="group-add-btn" style="margin-top:0;width:auto;white-space:nowrap;">添加</button>
      </div>
      <div id="group-list">
        ${groups.length === 0 ? '<div class="empty-state">暂无分组</div>' : ''}
        ${groups.map(g => `
          <div class="char-manage-item" style="justify-content:space-between;">
            <span>${g.name}</span>
            <button class="char-manage-btn delete" data-delgroup="${g.id}">删除</button>
          </div>
        `).join('')}
      </div>
    `;
    container.querySelector('#group-add-btn').addEventListener('click', async () => {
      const name = container.querySelector('#group-name-input').value.trim();
      if (!name) { Toast.show('请输入分组名称'); return; }
      await DB.put('groups', { name, characterIds: [] });
      Toast.show(`分组「${name}」已创建`);
      this.renderGroupManage();
    });
    container.querySelectorAll('[data-delgroup]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.delgroup);
        await DB.delete('groups', id);
        Toast.show('分组已删除');
        this.renderGroupManage();
      });
    });
  }
};

// ===== discover_list =====
const Discover = {
  init() {
    this.renderDiscoverList();
  },
  renderDiscoverList() {
    const container = document.getElementById('discover-list');
    if (!container) return;
    container.innerHTML = `
      <div class="discover-item" data-discover="create-character">
        <div class="discover-item-icon">
          <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
        </div>
        <span class="discover-item-text">创建角色</span>
        <span class="discover-item-arrow">
          <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </div>
      <div class="discover-item" data-discover="moments">
        <div class="discover-item-icon">
          <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>
        </div>
        <span class="discover-item-text">朋友圈</span>
        <span class="discover-item-arrow">
          <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </div>
      <div class="discover-item" data-discover="diary">
        <div class="discover-item-icon">
          <svg class="icon" viewBox="0 0 24 24"><path d="M4 4h16v2H4V4zm0 6h16v2H4v-2zm0 6h10v2H4v-2z"/></svg>
        </div>
        <span class="discover-item-text">日记</span>
        <span class="discover-item-arrow">
          <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </div>
    `;
    container.querySelectorAll('.discover-item').forEach(item => {
      item.addEventListener('click', async () => {
        const action = item.dataset.discover;
        if (action === 'create-character') {
          PageManager.navigateTo('character-create');
          await CharacterManager.renderCreateForm();
        } else if (action === 'moments') {
          PageManager.navigateTo('moments');
          Moments.render();
        } else if (action === 'diary') {
          PageManager.navigateTo('diary');
          Diary.render();
        }
      });
    });
  }
};

/* ===== 朋友圈 ===== */
const Moments = {
  _composeImages: [],

  async render(charId = null) {
    const container = document.getElementById('moments-list');
    if (!container) return;
    let posts = await DB.getAll('moments');
    if (charId !== null && charId !== undefined) posts = posts.filter(post => Number(post.charId) === Number(charId));
    posts.sort((a, b) => b.date - a.date);

    if (posts.length === 0) {
      container.innerHTML = '<div class="empty-feed">还没有动态，点右上角 + 发布第一条吧</div>';
      return;
    }

    const chars = await DB.getAll('characters');
    const charMap = {};
    chars.forEach(c => { charMap[c.id] = c; });
    const userProfile = await DB.get('settings', 'user_profile');
    const userName = userProfile?.userNickname || '我';
    const userAvatar = userProfile?.userAvatarDataUrl || '';
    charMap[0] = { id: 0, name: userName, avatar: userAvatar, avatarBlob: null };

    container.innerHTML = posts.map(post => {
      const c = charMap[post.charId] || {};
      const avatar = c.id === 0 ? c.avatar : (c.avatarBlob ? URL.createObjectURL(c.avatarBlob) : '');
      const name = c.name || 'TA';
      const images = post.images?.length
        ? `<div class="moment-images">${post.images.map(img => `<img src="${img}" alt="">`).join('')}</div>`
        : '';
      const commentsHtml = this._renderComments(post.comments || []);

      return `<div class="moment-card" data-post-id="${post.id}">
        <div class="moment-header">
          <div class="moment-avatar">${avatar ? `<img src="${avatar}" alt="">` : ''}</div>
          <div>
            <div class="moment-name">${name}</div>
            <div class="moment-time">${Chat._formatTime(post.date)}</div>
          </div>
        </div>
        ${post.text ? `<div class="moment-text">${post.text}</div>` : ''}
        ${images}
        <div class="moment-actions">
          <span class="moment-action-btn moment-like-btn" data-post-id="${post.id}">
            <svg class="icon-sm" viewBox="0 0 24 24"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
            <span class="moment-like-count">${post.likes || 0}</span>
          </span>
          <span class="moment-action-btn moment-comment-btn" data-post-id="${post.id}">
            <svg class="icon-sm" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <span>${(post.comments || []).length || ''}</span>
          </span>
        </div>
        ${(post.comments || []).length ? `<div class="moment-comments">${commentsHtml}</div>` : ''}
        <div class="moment-comment-input-area" data-post-id="${post.id}">
          <input class="moment-comment-input" placeholder="写评论..." data-post-id="${post.id}">
          <button class="moment-comment-send" data-post-id="${post.id}">发送</button>
        </div>
      </div>`;
    }).join('');

    this._bindEvents(container, charMap);
  },

  _renderComments(comments) {
    return comments.map(cm => {
      const body = cm.replyTo
        ? `<span class="moment-comment-name" data-comment-id="${cm.id || 0}" data-comment-name="${cm.byName || '用户'}">${cm.byName || '用户'}</span> 回复 <span class="moment-comment-reply-to">${cm.replyTo}</span>：${cm.text}`
        : `<span class="moment-comment-name" data-comment-id="${cm.id || 0}" data-comment-name="${cm.byName || '用户'}">${cm.byName || '用户'}</span>：${cm.text}`;
      return `<div class="moment-comment-item" data-comment-id="${cm.id || 0}">
        <div class="moment-comment-body">${body}</div>
      </div>`;
    }).join('');
  },

  _bindEvents(container, charMap) {
    const self = this;
    self._ensureDeleteSheet();

    container.querySelectorAll('.moment-like-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const postId = parseFloat(btn.dataset.postId);
        const post = await DB.get('moments', postId);
        if (!post) return;
        post.likes = (post.likes || 0) + 1;
        await DB.put('moments', post);
        self.render();
      });
    });

    container.querySelectorAll('.moment-comment-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const postId = btn.dataset.postId;
        container.querySelectorAll('.moment-comment-input-area.show').forEach(a => a.classList.remove('show'));
        const inputArea = container.querySelector(`.moment-comment-input-area[data-post-id="${postId}"]`);
        if (inputArea) {
          container.querySelectorAll('.moment-comment-input-area').forEach(a => { delete a.dataset.replyToId; delete a.dataset.replyToName; });
          inputArea.classList.add('show');
          const input = inputArea.querySelector('.moment-comment-input');
          if (input) { input.placeholder = '写评论...'; input.value = ''; setTimeout(() => input.focus(), 100); }
        }
      });
    });

    container.querySelectorAll('.moment-comment-name').forEach(nameEl => {
      nameEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const commentName = nameEl.dataset.commentName;
        const card = nameEl.closest('.moment-card');
        const postId = card?.dataset.postId;
        if (!postId || !commentName) return;
        container.querySelectorAll('.moment-comment-input-area.show').forEach(a => a.classList.remove('show'));
        container.querySelectorAll('.moment-comment-input-area').forEach(a => { delete a.dataset.replyToId; delete a.dataset.replyToName; });
        const inputArea = container.querySelector(`.moment-comment-input-area[data-post-id="${postId}"]`);
        if (inputArea) {
          inputArea.classList.add('show');
          inputArea.dataset.replyToName = commentName;
          const input = inputArea.querySelector('.moment-comment-input');
          if (input) { input.placeholder = `回复 ${commentName}...`; input.value = ''; setTimeout(() => input.focus(), 100); }
        }
      });
    });

    container.querySelectorAll('.moment-comment-send').forEach(btn => {
      btn.addEventListener('click', async () => {
        const postId = parseFloat(btn.dataset.postId);
        const inputArea = container.querySelector(`.moment-comment-input-area[data-post-id="${postId}"]`);
        const input = inputArea?.querySelector('.moment-comment-input');
        const text = input?.value?.trim();
        if (!text) return;
        const post = await DB.get('moments', postId);
        if (!post) return;
        post.comments = post.comments || [];
        const comment = { id: Date.now() + Math.random(), byName: charMap[0]?.name || '我', text, date: Date.now(), replyTo: null };
        const replyToName = inputArea?.dataset.replyToName;
        if (replyToName) comment.replyTo = replyToName;
        post.comments.push(comment);
        await DB.put('moments', post);
        if (inputArea) { delete inputArea.dataset.replyToId; delete inputArea.dataset.replyToName; }
        self.render();
        if (post.charId !== 0) {
          self._aiReplyComment(post.id, post.charId, comment, charMap);
        }
      });
    });

    container.querySelectorAll('.moment-comment-input').forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          const sendBtn = container.querySelector(`.moment-comment-send[data-post-id="${input.dataset.postId}"]`);
          if (sendBtn) sendBtn.click();
        }
      });
    });

    this._bindLongPress(container, '.moment-comment-item', (el) => {
      const commentId = parseFloat(el.dataset.commentId);
      const card = el.closest('.moment-card');
      const postId = parseFloat(card?.dataset.postId);
      if (!postId || !commentId) return;
      self._showDeleteSheet('删除这条评论？', async () => {
        const post = await DB.get('moments', postId);
        if (!post) return;
        post.comments = (post.comments || []).filter(c => c.id !== commentId);
        await DB.put('moments', post);
        Toast.show('评论已删除');
        self.render();
      });
    });

    this._bindLongPress(container, '.moment-card', (el) => {
      const postId = parseFloat(el.dataset.postId);
      if (!postId) return;
      self._showDeleteSheet('删除这条动态？', async () => {
        await DB.delete('moments', postId);
        Toast.show('动态已删除');
        self.render();
      });
    });
  },

  _bindLongPress(container, selector, callback) {
    container.querySelectorAll(selector).forEach(el => {
      let timer = null, startX, startY;
      const start = (e) => {
        const touch = e.touches ? e.touches[0] : e;
        startX = touch ? touch.clientX : e.clientX;
        startY = touch ? touch.clientY : e.clientY;
        timer = setTimeout(() => { timer = null; callback(el); }, 500);
      };
      const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
      const move = (e) => {
        if (!timer) return;
        const touch = e.touches ? e.touches[0] : e;
        const cx = touch ? touch.clientX : e.clientX;
        const cy = touch ? touch.clientY : e.clientY;
        if (Math.abs(cx - startX) > 10 || Math.abs(cy - startY) > 10) cancel();
      };
      el.addEventListener('mousedown', start);
      el.addEventListener('mouseup', cancel);
      el.addEventListener('mouseleave', cancel);
      el.addEventListener('mousemove', move);
      el.addEventListener('touchstart', start, { passive: true });
      el.addEventListener('touchend', cancel);
      el.addEventListener('touchmove', move, { passive: true });
    });
  },

  _ensureDeleteSheet() {
    if (document.getElementById('delete-sheet')) return;
    const ov = document.createElement('div');
    ov.id = 'delete-sheet';
    ov.className = 'delete-sheet-overlay hidden';
    ov.innerHTML = '<div class="delete-sheet"><button class="delete-sheet-del">确认删除</button><button class="delete-sheet-cancel">取消</button></div>';
    ov.querySelector('.delete-sheet-cancel').addEventListener('click', () => ov.classList.add('hidden'));
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.classList.add('hidden'); });
    document.body.appendChild(ov);
  },

  _showDeleteSheet(text, onConfirm) {
    const ov = document.getElementById('delete-sheet');
    if (!ov) return;
    const delBtn = ov.querySelector('.delete-sheet-del');
    delBtn.textContent = text || '确认删除';
    const handler = () => { ov.classList.add('hidden'); onConfirm(); };
    delBtn.replaceWith(delBtn.cloneNode(true));
    ov.querySelector('.delete-sheet-del').addEventListener('click', handler);
    ov.classList.remove('hidden');
  },

  async _aiReplyComment(postId, charId, userComment, charMap) {
    try {
      const character = await DB.get('characters', charId);
      if (!character) return;
      const post = await DB.get('moments', postId);
      if (!post) return;
      const recentComments = (post.comments || []).slice(-5).map(c =>
        `${c.byName || '用户'}：${c.text}${c.replyTo ? '（回复' + c.replyTo + '）' : ''}`
      ).join('\n');
      const template = await Prompts.get('momentsComment');
      const prompt = template
        .replace(/\{postText\}/g, post.text || '（图片动态）')
        .replace(/\{recentComments\}/g, recentComments)
        .replace(/\{characterName\}/g, character.name)
        .replace(/\{userName\}/g, userComment.byName)
        .replace(/\{userComment\}/g, userComment.text);
      const reply = await AIService._generateText(character, prompt);
      if (!reply || !reply.trim()) return;
      const freshPost = await DB.get('moments', postId);
      if (!freshPost) return;
      freshPost.comments = freshPost.comments || [];
      freshPost.comments.push({
        id: Date.now() + Math.random(),
        byName: character.name,
        text: reply.trim(),
        date: Date.now(),
        replyTo: userComment.byName || '我'
      });
      await DB.put('moments', freshPost);
      this.render();
    } catch (e) {
      Log.error('Moments', 'AI回复评论失败', e);
    }
  },

  openCompose() {
    this._composeImages = [];
    const overlay = document.getElementById('compose-overlay');
    const text = document.getElementById('compose-text');
    const preview = document.getElementById('compose-images');
    const submit = document.getElementById('compose-submit');
    const fileInput = document.getElementById('compose-file');
    if (text) text.value = '';
    if (preview) preview.innerHTML = '';
    if (submit) submit.disabled = true;
    if (fileInput) fileInput.value = '';
    if (overlay) overlay.classList.remove('hidden');
    this._bindComposeEvents();
  },

  closeCompose() {
    document.getElementById('compose-overlay').classList.add('hidden');
  },

  _bindComposeEvents() {
    const text = document.getElementById('compose-text');
    const submit = document.getElementById('compose-submit');
    const fileInput = document.getElementById('compose-file');
    const preview = document.getElementById('compose-images');
    const overlay = document.getElementById('compose-overlay');

    const updateSubmit = () => {
      if (submit) submit.disabled = !(text?.value?.trim() || this._composeImages.length);
    };

    text.oninput = updateSubmit;

    fileInput.onchange = (e) => {
      const files = Array.from(e.target.files);
      files.forEach(f => {
        const r = new FileReader();
        r.onload = () => {
          this._composeImages.push(r.result);
          preview.innerHTML += `<img src="${r.result}" alt="">`;
          updateSubmit();
        };
        r.readAsDataURL(f);
      });
      fileInput.value = '';
    };

    document.getElementById('compose-cancel').onclick = () => this.closeCompose();
    overlay.onclick = (e) => { if (e.target === overlay) this.closeCompose(); };

    submit.onclick = async () => {
      const content = text.value.trim();
      if (!content && !this._composeImages.length) return;
      const postId = Date.now() + Math.random();
      await DB.put('moments', {
        id: postId,
        charId: 0,
        text: content,
        images: this._composeImages,
        likes: 0,
        comments: [],
        date: Date.now()
      });
      Toast.show('发布成功');
      this._composeImages = [];
      this.closeCompose();
      this.render();
      this._aiInteractWithUserPost(postId, content);
    };
  },

  async _aiInteractWithUserPost(postId, postText) {
    const chars = await DB.getAll('characters');
    if (!chars.length) return;
    const enabledChars = chars.filter(c => {
      const s = c.customSettings || {};
      return s.autoInteractMoments !== false;
    });
    if (!enabledChars.length) return;
    const count = Math.min(enabledChars.length, Math.random() < 0.5 ? 1 : 2);
    const shuffled = enabledChars.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, count);

    const template = await Prompts.get('momentsInteract');

    for (const character of selected) {
      try {
        const messages = await DB.getAllByIndex('messages', 'characterId', character.id);
        messages.sort((a, b) => a.date - b.date);
        const recentMsgs = messages.slice(-5).map(m =>
          `${m.role === 'user' ? '用户' : character.name}: ${m.content || m.text}`
        ).join('\n');

        const prompt = template
          .replace(/\{postText\}/g, postText)
          .replace(/\{recentMsgs\}/g, recentMsgs ? `\n你们最近的聊天记录（作为关系参考）：\n${recentMsgs}\n` : '')
          .replace(/\{characterName\}/g, character.name);

        const result = await AIService._generateText(character, prompt);
        const trimmed = result.trim();

        const post = await DB.get('moments', postId);
        if (!post) continue;

        if (trimmed.startsWith('LIKE')) {
          post.likes = (post.likes || 0) + 1;
          await DB.put('moments', post);
        } else if (trimmed.startsWith('COMMENT:')) {
          const commentText = trimmed.replace(/^COMMENT:\s*/, '').replace(/^"|"$/g, '');
          if (commentText && commentText.length > 0) {
            if (!Array.isArray(post.comments)) post.comments = [];
            post.comments.push({
              id: Date.now() + Math.random(),
              byName: character.name,
              text: commentText,
              date: Date.now()
            });
            await DB.put('moments', post);
          }
        }
      } catch (e) {
        Log.warn('Moments', `AI互动失败 [${character.name}]: ${e.message}`);
      }
    }
    this.render();
  },

  async aiCreatePost() {
    const chars = await DB.getAll('characters');
    if (!chars.length) { Toast.show('请先创建角色'); return; }
    const character = chars[Math.floor(Math.random() * chars.length)];
    Toast.show(`正在让 ${character.name} 发动态...`);
    try {
      const messages = await DB.getAllByIndex('messages', 'characterId', character.id);
      messages.sort((a, b) => a.date - b.date);
      const recentMsgs = messages.slice(-10).map(m =>
        `${m.role === 'user' ? '用户' : character.name}: ${m.content || m.text}`
      ).join('\n');
      const prompt = `请以${character.name}的身份发一条朋友圈动态，就像真人发朋友圈一样。\n${recentMsgs ? `最近与用户的聊天（供参考语气和话题）：\n${recentMsgs}\n` : ''}\n要求：20-50字，自然口语化，不要带引号和前缀，直接输出动态内容。`;
      const result = await AIService._generateText(character, prompt);
      const text = result.trim();
      if (!text) { Toast.show('AI 未生成内容'); return; }
      await DB.put('moments', {
        id: Date.now() + Math.random(),
        charId: character.id,
        text,
        images: [],
        likes: 0,
        comments: [],
        date: Date.now()
      });
      Toast.show(`${character.name} 发了一条动态`);
      this.render();
    } catch (e) {
      Log.error('Moments', 'AI发动态失败', e);
      Toast.show('生成失败: ' + e.message);
    }
  }
};

// ===== memories_render (独立 App 模块) =====
const Memories = {
  _selectedCharId: null,
  _extractCount: 20,

  async render() {
    const container = document.getElementById('memories-content');
    if (!container) return;
    const chars = await DB.getAll('characters');

    if (chars.length === 0) {
      container.innerHTML = '<div class="empty-feed">暂无角色，请先进入「聊天」的发现页创建角色</div>';
      return;
    }

    const allMemories = await DB.getAll('memories');
    let html = '<div class="char-list">';
    for (const c of chars) {
      const avatarHtml = c.avatarBlob ? `<img src="${URL.createObjectURL(c.avatarBlob)}" alt="">` : '';
      const count = allMemories.filter(m => m.charId === c.id).length;
      html += `<div class="char-list-item" data-char-id="${c.id}">
        <div class="char-list-avatar">${avatarHtml}</div>
        <div class="char-list-info">
          <div class="char-list-name">${c.name}</div>
          <div class="char-list-desc">${count} 条记忆</div>
        </div>
        <div class="char-list-arrow">→</div>
      </div>`;
    }
    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('.char-list-item').forEach(item => {
      item.addEventListener('click', () => {
        const charId = parseInt(item.dataset.charId);
        this._selectedCharId = charId;
        this.renderChar(charId);
      });
    });
  },

  async renderChar(charId) {
    await PageManager.navigateTo('memories-char');
    const character = await DB.get('characters', charId);
    if (!character) return;

    const titleEl = document.getElementById('memories-char-title');
    if (titleEl) titleEl.textContent = `${character.name} 的记忆`;

    const container = document.getElementById('memories-char-content');
    const allMemories = await DB.getAll('memories');
    allMemories.sort((a, b) => b.date - a.date);
    const filtered = allMemories.filter(m => m.charId === charId);

    const controlsHtml = `
      <div class="generate-controls">
        <label>分析条数</label>
        <input type="number" id="memory-extract-count" value="${this._extractCount}" min="5" max="50">
        <button id="memory-generate-btn">提取新记忆</button>
      </div>`;

    const listHtml = filtered.length === 0
      ? `<div class="empty-feed">${character.name} 暂无记忆，点击上方按钮从聊天记录中提取</div>`
      : filtered.map(m => `
        <div class="memory-card" data-memory-id="${m.id}">
          <button class="memory-card-del" title="删除">×</button>
          <div class="memory-card-text" contenteditable="true" data-memory-id="${m.id}">${m.text || ''}</div>
          <div class="memory-card-time" style="margin-top:4px;">${Chat._formatTime(m.date)}</div>
        </div>`).join('');

    container.innerHTML = controlsHtml + listHtml;

    const countInput = document.getElementById('memory-extract-count');
    if (countInput) {
      countInput.addEventListener('change', () => {
        const v = parseInt(countInput.value);
        this._extractCount = Math.max(5, Math.min(50, v || 20));
        countInput.value = this._extractCount;
      });
    }

    const genBtn = document.getElementById('memory-generate-btn');
    if (genBtn) genBtn.addEventListener('click', () => this.generate());

    container.querySelectorAll('.memory-card-text[contenteditable]').forEach(el => {
      el.addEventListener('blur', async () => {
        const id = parseFloat(el.dataset.memoryId);
        const text = el.textContent.trim();
        if (!text) return;
        const mem = await DB.get('memories', id);
        if (mem) { mem.text = text; await DB.put('memories', mem); }
      });
    });

    container.querySelectorAll('.memory-card-del').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const card = btn.closest('.memory-card');
        const id = parseFloat(card?.dataset.memoryId);
        if (!id) return;
        await DB.delete('memories', id);
        this.renderChar(this._selectedCharId);
      });
    });
  },

  async generate() {
    if (!this._selectedCharId) { Toast.show('请先选择角色'); return; }
    const character = await DB.get('characters', this._selectedCharId);
    if (!character) return;
    const count = this._extractCount;
    Toast.show(`正在分析最近 ${count} 条消息...`);
    const messages = await DB.getAllByIndex('messages', 'characterId', this._selectedCharId);
    messages.sort((a, b) => a.date - b.date);
    const recent = messages.slice(-count);
    if (!recent.length) { Toast.show('暂无聊天记录'); return; }
    const convoText = recent.map(m =>
      `${m.role === 'user' ? '用户' : character.name}: ${m.content || m.text}`
    ).join('\n');
    const template = await Prompts.get('memoryExtract');
    const prompt = template
      .replace(/\{characterName\}/g, character.name)
      .replace(/\{convoText\}/g, convoText);
    try {
      const result = await AIService._generateText(character, prompt);
      const lines = result.split('\n').filter(l => l.trim().startsWith('-'));
      let added = 0;
      for (const line of lines) {
        const text = line.replace(/^-\s*/, '').trim();
        if (!text) continue;
        await DB.put('memories', { id: Date.now() + Math.random(), charId: this._selectedCharId, text, date: Date.now() });
        added++;
      }
      this.renderChar(this._selectedCharId);
      Toast.show(`已生成 ${added} 条记忆`);
    } catch (e) {
      Log.error('Memories', '生成记忆失败', e);
      Toast.show('生成失败: ' + e.message);
    }
  }
};

// ===== diary_render =====
const Diary = {
  _selectedCharId: null,

  async render() {
    const container = document.getElementById('diary-content');
    if (!container) return;
    const chars = await DB.getAll('characters');

    if (chars.length === 0) {
      container.innerHTML = '<div class="empty-feed">暂无角色，请先创建角色</div>';
      return;
    }

    const allDiaries = await DB.getAll('diaries');
    let html = '<div class="char-list">';
    for (const c of chars) {
      const avatarHtml = c.avatarBlob ? `<img src="${URL.createObjectURL(c.avatarBlob)}" alt="">` : '';
      const count = allDiaries.filter(d => d.charId === c.id).length;
      html += `<div class="char-list-item" data-char-id="${c.id}">
        <div class="char-list-avatar">${avatarHtml}</div>
        <div class="char-list-info">
          <div class="char-list-name">${c.name}</div>
          <div class="char-list-desc">${count}篇日记</div>
        </div>
        <div class="char-list-arrow">→</div>
      </div>`;
    }
    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('.char-list-item').forEach(item => {
      item.addEventListener('click', () => {
        const charId = parseInt(item.dataset.charId);
        this._selectedCharId = charId;
        this.renderChar(charId);
      });
    });
  },

  async renderChar(charId) {
    await PageManager.navigateTo('diary-char');
    const character = await DB.get('characters', charId);
    if (!character) return;

    const titleEl = document.getElementById('diary-char-title');
    if (titleEl) titleEl.textContent = character.name;

    const container = document.getElementById('diary-char-content');
    const allDiaries = await DB.getAll('diaries');
    allDiaries.sort((a, b) => b.date - a.date);
    const filtered = allDiaries.filter(d => d.charId === charId);

    const btnHtml = '<div class="generate-controls"><button id="diary-generate-btn" style="width:100%;">生成日记</button></div>';

    const listHtml = filtered.length === 0
      ? `<div class="empty-feed">${character.name}暂无日记，点击生成按钮</div>`
      : filtered.map(d => `
        <div class="memory-card">
          <div class="memory-card-text" style="white-space:pre-wrap;">${d.text || ''}</div>
          <div class="memory-card-time" style="margin-top:4px;">${Chat._formatTime(d.date)}</div>
        </div>`).join('');

    container.innerHTML = btnHtml + listHtml;

    const genBtn = document.getElementById('diary-generate-btn');
    if (genBtn) genBtn.addEventListener('click', () => this.generate());
  },

  async generate() {
    if (!this._selectedCharId) { Toast.show('请先选择角色'); return; }
    const character = await DB.get('characters', this._selectedCharId);
    if (!character) return;
    Toast.show('正在生成日记...');
    const messages = await DB.getAllByIndex('messages', 'characterId', this._selectedCharId);
    messages.sort((a, b) => a.date - b.date);
    const recent = messages.slice(-20);
    const convoText = recent.map(m =>
      `${m.role === 'user' ? '用户' : character.name}: ${m.content || m.text}`
    ).join('\n');
    const template = await Prompts.get('diaryGenerate');
    const prompt = template
      .replace(/\{characterName\}/g, character.name)
      .replace(/\{convoText\}/g, convoText);
    try {
      const result = await AIService._generateText(character, prompt);
      await DB.put('diaries', { id: Date.now() + Math.random(), charId: this._selectedCharId, text: result.trim(), date: Date.now() });
      this.renderChar(this._selectedCharId);
      Toast.show('日记已生成');
    } catch (e) {
      Log.error('Diary', '生成日记失败', e);
      Toast.show('生成失败: ' + e.message);
    }
  }
};

// ===== me_profile =====
const Me = {
  init() { this.render(); },
  async render() {
    const container = document.getElementById('me-content');
    if (!container) return;
    const settings = await DB.get('settings', 'user_profile');
    const nickname = settings?.userNickname || '未设置昵称';
    const avatarHTML = settings?.userAvatarDataUrl
      ? `<img src="${settings.userAvatarDataUrl}" alt="">`
      : '<svg class="icon icon-lg" style="color:var(--text-tertiary);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
    container.innerHTML = `
      <div class="me-profile">
        <div class="me-avatar" id="me-avatar-edit">${avatarHTML}</div>
        <div class="me-nickname" id="me-nickname-edit">${nickname}</div>
      </div>
      <div class="me-menu-item" data-me-nav="character-manage">角色管理<span class="me-menu-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
      <div class="me-menu-item" data-me-nav="group-manage">分组管理<span class="me-menu-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
      <div class="me-menu-item" data-me-nav="prompt-editor">Prompt 编辑<span class="me-menu-item-arrow">
        <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
      </span></div>
    `;
    container.querySelector('#me-avatar-edit')?.addEventListener('click', () => Me.editAvatar());
    container.querySelector('#me-nickname-edit')?.addEventListener('click', () => Me.editNickname());

    const navMap = {
      'character-manage': () => { PageManager.navigateTo('character-manage'); CharacterManager.renderManageList(); },
      'group-manage': () => { PageManager.navigateTo('group-manage'); Settings.renderGroupManage(); },
      'prompt-editor': () => { PageManager.navigateTo('prompt-editor'); Prompts.render(); }
    };
    container.querySelectorAll('[data-me-nav]')?.forEach(item => {
      item.addEventListener('click', () => {
        const nav = item.dataset.meNav;
        if (navMap[nav]) navMap[nav]();
      });
    });
  },
  async editAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = async () => {
          const existing = await DB.get('settings', 'user_profile') || { id: 'user_profile' };
          existing.userAvatarDataUrl = reader.result;
          await DB.put('settings', existing);
          this.render();
          Toast.show('头像已更新');
        };
        reader.readAsDataURL(file);
      }
    });
    input.click();
  },

  async editNickname() {
    const settings = await DB.get('settings', 'user_profile');
    const nickname = prompt('输入昵称:', settings?.userNickname || '');
    if (nickname !== null) {
      const existing = await DB.get('settings', 'user_profile') || { id: 'user_profile' };
      existing.userNickname = nickname.trim();
      await DB.put('settings', existing);
      this.render();
    }
  }
};

// ===== prompts_manager =====
const Prompts = {
  DEFAULT: {
    chat: `你正在进行角色扮演。以下是你的角色设定，请严格按照设定回复：\n\n【基本信息】\n名称：{char.name}\n性别：{char.gender}\n年龄：{char.age}\n与用户的关系：{char.relationship}\n\n【性格特质】\n{char.personality}\n\n【性格五维(OCEAN)】\n{oceanDesc}\n\n【背景故事】\n{char.backstory}\n\n【说话风格】\n{char.speechStyle}\n\n【补充设定】\n{char.notes}\n\n请在回复时完全投入角色，不要跳出角色设定。使用自然的口语化语言。`,
    momentsComment: `你在朋友圈发了一条动态："{postText}"\n有人在动态下留了评论。最近评论如下：\n{recentComments}\n请以{characterName}的身份，回复用户"{userName}"的评论"{userComment}"。\n回复要自然，15-40字，不加引号不加前缀。`,
    momentsInteract: `你看到朋友发了一条朋友圈："{postText}"\n{recentMsgs}\n请以{characterName}的身份决定如何互动。回复格式：\n- 只点赞：LIKE\n- 评论：COMMENT: {15-35字的评论内容}\n- 不互动：NONE\n只回复上述格式之一，不要多输出任何内容。`,
    memoryExtract: `以下是用户与{characterName}的真实聊天记录，请严格基于这些记录提取关键信息:\n{convoText}\n\n请提取3-5条重要记忆。每条不超过30字。只能提取聊天中明确出现的信息，禁止编造或推测。每行以"- "开头，只输出记忆内容。`,
    diaryGenerate: `以{characterName}的身份写一篇简短私密日记。今天与用户的聊天:\n{convoText}\n\n第一人称，80-150字。`
  },

  async get(key) {
    const settings = await DB.get('settings', 'custom_prompts');
    return (settings && settings[key]) ? settings[key] : this.DEFAULT[key];
  },

  async render() {
    const container = document.getElementById('prompt-editor-content');
    if (!container) return;
    const settings = await DB.get('settings', 'custom_prompts') || {};
    const labels = {
      chat: '聊天系统提示词',
      momentsComment: '朋友圈评论回复提示词',
      momentsInteract: '朋友圈AI互动提示词',
      memoryExtract: '记忆提取提示词',
      diaryGenerate: '日记生成提示词'
    };
    let html = '';
    for (const [key, label] of Object.entries(labels)) {
      const customVal = settings[key] !== undefined ? settings[key] : '';
      const isCustom = customVal && customVal !== this.DEFAULT[key];
      const displayVal = customVal || this.DEFAULT[key];
      html += `<div class="prompt-editor-item">
        <div class="prompt-editor-label">${label}</div>
        <textarea class="prompt-editor-textarea" data-prompt-key="${key}" data-default="${this.DEFAULT[key].replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}">${displayVal.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</textarea>
        ${isCustom ? `<div class="prompt-editor-default" style="color:var(--success);">已自定义</div>` : `<div class="prompt-editor-default">可修改以上文本保存为自定义模板</div>`}
      </div>`;
    }
    html += '<button class="form-btn" id="prompt-save-btn">保存所有 Prompt</button>';
    container.innerHTML = html;

    document.getElementById('prompt-save-btn')?.addEventListener('click', async () => {
      const custom = await DB.get('settings', 'custom_prompts') || { id: 'custom_prompts' };
      container.querySelectorAll('.prompt-editor-textarea').forEach(ta => {
        const key = ta.dataset.promptKey;
        const val = ta.value.trim();
        const def = ta.dataset.default.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
        if (val && val !== def) custom[key] = val;
        else delete custom[key];
      });
      await DB.put('settings', custom);
      Toast.show('Prompt 已保存');
    });
  }
};

// ===== friend_settings =====
const FriendSettings = {
  _currentCharId: null,

  async open(charId) {
    this._currentCharId = charId;
    await PageManager.navigateTo('friend-settings');
    const char = await DB.get('characters', charId);
    if (!char) return;
    const title = document.getElementById('friend-settings-title');
    if (title) title.textContent = char.name + ' 设置';

    const settings = char.customSettings || {};

    const container = document.getElementById('friend-settings-content');
    if (!container) return;
    container.innerHTML = `
      <div class="prompt-editor-item">
        <div class="prompt-editor-label">自定义系统提示词（覆盖角色设定）</div>
        <textarea class="prompt-editor-textarea" id="fs-prompt-override" placeholder="留空则使用角色默认设定">${(settings.promptOverride || '').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</textarea>
      </div>
      <div class="friend-setting-item">
        <div>
          <div class="friend-setting-label">自动互动朋友圈</div>
          <div class="friend-setting-desc">你发朋友圈时，此角色是否自动点赞或评论</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="fs-auto-interact" ${settings.autoInteractMoments !== false ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>
      <button class="form-btn" id="fs-save-btn" style="margin-top:16px;">保存设置</button>
    `;

    document.getElementById('fs-save-btn')?.addEventListener('click', async () => {
      const promptOverride = document.getElementById('fs-prompt-override')?.value?.trim() || '';
      const autoInteract = document.getElementById('fs-auto-interact')?.checked !== false;
      const freshChar = await DB.get('characters', charId);
      if (freshChar) {
        freshChar.customSettings = { promptOverride, autoInteractMoments: autoInteract };
        await DB.put('characters', freshChar);
      }
      Toast.show('好友设置已保存');
    });
  }
};

// ===== worldbook_manager (独立 App 模块) =====
const Worldbook = {
  _editingId: null,

  _escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  },

  _parseKeywords(raw) {
    if (Array.isArray(raw)) {
      return [...new Set(raw.map(k => String(k).trim()).filter(Boolean))];
    }
    if (typeof raw !== 'string') return [];
    return [...new Set(raw.split(/[,，;；、\n]+/).map(k => k.trim()).filter(Boolean))];
  },

  async isGloballyEnabled() {
    const config = await DB.get('settings', 'worldbook_config');
    return config?.enabled !== false;
  },

  async setGloballyEnabled(enabled) {
    const config = await DB.get('settings', 'worldbook_config') || { id: 'worldbook_config' };
    config.enabled = !!enabled;
    await DB.put('settings', config);
  },

  async buildContext(scanText = '', currentCharacter = null) {
    const enabled = await this.isGloballyEnabled();
    if (!enabled) return '';

    const entries = await DB.getAll('worldbook');
    if (!entries.length) return '';

    const currentCharId = currentCharacter?.id != null ? Number(currentCharacter.id) : null;
    const lowerText = (scanText || '').toLowerCase();

    const matched = entries.filter(e => {
      if (!e.content || !e.content.trim()) return false;

      const boundIds = Array.isArray(e.characterIds) ? e.characterIds.map(Number) : [];
      if (boundIds.length > 0) {
        if (currentCharId == null || !boundIds.includes(currentCharId)) {
          return false;
        }
      }

      if (e.constant) return true;

      const kws = this._parseKeywords(e.keywords);
      return kws.length > 0 && kws.some(kw => lowerText.includes(kw.toLowerCase()));
    });

    if (!matched.length) return '';
    matched.sort((a, b) => (b.constant ? 1 : 0) - (a.constant ? 1 : 0));

    const lines = matched.map(e => `- 【${e.title || '未命名设定'}】${e.content.trim()}`);
    return `\n\n【世界书设定】\n${lines.join('\n')}`;
  },

  async render() {
    const container = document.getElementById('worldbook-content');
    if (!container) return;

    const [entries, isEnabled, allChars] = await Promise.all([
      DB.getAll('worldbook'),
      this.isGloballyEnabled(),
      DB.getAll('characters')
    ]);

    const charMap = {};
    allChars.forEach(c => { charMap[c.id] = c.name; });

    entries.sort((a, b) => {
      if (!!b.constant !== !!a.constant) return b.constant ? 1 : -1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    const constCount = entries.filter(e => e.constant).length;

    const globalSwitchHtml = `
      <div class="wb-global-switch">
        <div>
          <div class="wb-global-title">启用世界书</div>
          <div class="wb-global-desc">${isEnabled ? '世界书已开启，符合条件的设定将自动注入对话' : '世界书已停用，所有设定暂停注入'}</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="wb-global-toggle" ${isEnabled ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>
    `;

    const toolbarHtml = `
      <div class="wb-toolbar">
        <span class="wb-stats">共 ${entries.length} 条 · 常驻 ${constCount} 条</span>
        <button class="wb-tool-btn" id="wb-import-btn">导入 JSON</button>
        <button class="wb-tool-btn" id="wb-export-btn">导出 JSON</button>
      </div>
    `;

    const listHtml = entries.length === 0
      ? '<div class="empty-state" style="padding:60px 0;">暂无世界书设定，点右上角 + 新建或导入 JSON</div>'
      : entries.map(e => {
          const kws = this._parseKeywords(e.keywords);
          const boundIds = Array.isArray(e.characterIds) ? e.characterIds.map(Number) : [];
          const boundNames = boundIds.map(id => charMap[id]).filter(Boolean);
          const scopeLabel = boundNames.length ? `绑定: ${boundNames.join('、')}` : '全部角色通用';

          const kwHtml = kws.length
            ? `<div class="wb-keywords-row">${kws.map(k => `<span class="wb-keyword-tag">${this._escapeHTML(k)}</span>`).join('')}</div>`
            : (e.constant ? '' : '<div class="wb-keywords-row"><span class="wb-keyword-tag" style="color:var(--text-tertiary);">未设置关键词（不会自动触发）</span></div>');

          return `
            <div class="wb-card" data-wb-id="${e.id}">
              <div class="wb-card-header">
                <div class="wb-card-title">${this._escapeHTML(e.title || '未命名设定')}</div>
                <span class="wb-badge-scope">${this._escapeHTML(scopeLabel)}</span>
                ${e.constant ? '<span class="wb-badge-constant">常驻</span>' : ''}
              </div>
              ${kwHtml}
              <div class="wb-card-preview">${this._escapeHTML(e.content || '')}</div>
              <div class="wb-card-footer">
                <label class="wb-constant-inline">
                  <span class="toggle-switch" style="transform:scale(0.85);transform-origin:left center;">
                    <input type="checkbox" class="wb-toggle-constant" data-id="${e.id}" ${e.constant ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                  </span>
                  <span>常驻</span>
                </label>
                <div class="wb-card-actions">
                  <button class="char-manage-btn edit" data-wb-edit="${e.id}">编辑</button>
                  <button class="char-manage-btn delete" data-wb-del="${e.id}">删除</button>
                </div>
              </div>
            </div>
          `;
        }).join('');

    container.innerHTML = globalSwitchHtml + toolbarHtml + listHtml;

    document.getElementById('wb-global-toggle')?.addEventListener('change', async (ev) => {
      await this.setGloballyEnabled(ev.target.checked);
      Toast.show(ev.target.checked ? '世界书已开启' : '世界书已停用');
      this.render();
    });

    document.getElementById('wb-import-btn')?.addEventListener('click', () => this.importJSON());
    document.getElementById('wb-export-btn')?.addEventListener('click', () => this.exportJSON());

    container.querySelectorAll('.wb-toggle-constant').forEach(checkbox => {
      checkbox.addEventListener('change', async () => {
        const id = Number(checkbox.dataset.id);
        const item = await DB.get('worldbook', id);
        if (!item) return;
        item.constant = checkbox.checked;
        item.updatedAt = Date.now();
        await DB.put('worldbook', item);
        this.render();
      });
    });

    container.querySelectorAll('[data-wb-edit]').forEach(btn => {
      btn.addEventListener('click', () => this.openEdit(Number(btn.dataset.wbEdit)));
    });

    container.querySelectorAll('[data-wb-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.wbDel);
        if (!confirm('确定删除这条世界书设定？')) return;
        await DB.delete('worldbook', id);
        Toast.show('已删除');
        this.render();
      });
    });
  },

  async openEdit(id = null) {
    this._editingId = id;
    const [existing, allChars] = await Promise.all([
      id ? DB.get('worldbook', id) : Promise.resolve(null),
      DB.getAll('characters')
    ]);

    if (id && !existing) {
      Toast.show('设定不存在');
      return;
    }

    const titleEl = document.getElementById('wb-edit-title');
    if (titleEl) titleEl.textContent = existing ? '编辑设定' : '新建设定';

    const container = document.getElementById('worldbook-edit-form');
    if (!container) return;

    const kwString = existing ? this._parseKeywords(existing.keywords).join(', ') : '';
    const boundIds = Array.isArray(existing?.characterIds) ? existing.characterIds.map(Number) : [];

    const charChipsHtml = allChars.length
      ? `
        <div class="form-group">
          <div class="form-label">适用角色（不选表示对所有角色通用）</div>
          <div class="group-chips" id="wb-char-chips">
            ${allChars.map(c => `
              <span class="group-chip-select ${boundIds.includes(c.id) ? 'selected' : ''}" data-cid="${c.id}">${this._escapeHTML(c.name || '未命名')}</span>
            `).join('')}
          </div>
        </div>
      `
      : `<div class="form-group"><div class="form-label">适用角色</div><div style="font-size:var(--font-xs);color:var(--text-tertiary);">暂无角色，该设定将默认对全部角色通用</div></div>`;

    container.innerHTML = `
      <div class="form-group">
        <div class="form-label">标题</div>
        <input class="form-input" id="wb-title" value="${this._escapeHTML(existing?.title || '')}" placeholder="例如：魔法学院背景">
      </div>
      <div class="form-group">
        <div class="form-label">关键词（多个用逗号、顿号、分号或换行分隔）</div>
        <input class="form-input" id="wb-keywords" value="${this._escapeHTML(kwString)}" placeholder="例如：魔法, 魔力, 学院">
        <div class="wb-keywords-row" id="wb-keywords-preview"></div>
      </div>
      <div class="friend-setting-item" style="margin-bottom:var(--spacing-xl);">
        <div>
          <div class="friend-setting-label">常驻</div>
          <div class="friend-setting-desc">开启后每次对话都会带上，无需触发关键词</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="wb-constant" ${existing?.constant ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>
      ${charChipsHtml}
      <div class="form-group">
        <div class="form-label">内容</div>
        <textarea class="form-textarea" id="wb-content" style="min-height:140px;" placeholder="填写设定正文...">${this._escapeHTML(existing?.content || '')}</textarea>
      </div>
      <button class="form-btn" id="wb-save-btn">${existing ? '保存修改' : '创建设定'}</button>
      ${existing ? '<button class="wb-btn-danger" id="wb-delete-btn">删除此设定</button>' : ''}
    `;

    const kwInput = document.getElementById('wb-keywords');
    const kwPreview = document.getElementById('wb-keywords-preview');
    const updatePreview = () => {
      const kws = this._parseKeywords(kwInput?.value || '');
      if (kwPreview) {
        kwPreview.innerHTML = kws.map(k => `<span class="wb-keyword-tag">${this._escapeHTML(k)}</span>`).join('');
      }
    };
    updatePreview();
    kwInput?.addEventListener('input', updatePreview);

    container.querySelectorAll('#wb-char-chips .group-chip-select').forEach(chip => {
      chip.addEventListener('click', () => chip.classList.toggle('selected'));
    });

    document.getElementById('wb-save-btn')?.addEventListener('click', async () => {
      const title = document.getElementById('wb-title')?.value?.trim() || '';
      const keywords = this._parseKeywords(document.getElementById('wb-keywords')?.value || '');
      const constant = !!document.getElementById('wb-constant')?.checked;
      const content = document.getElementById('wb-content')?.value?.trim() || '';

      const selectedCharIds = [];
      container.querySelectorAll('#wb-char-chips .group-chip-select.selected').forEach(c => {
        selectedCharIds.push(Number(c.dataset.cid));
      });

      if (!title) { Toast.show('请输入标题'); return; }
      if (!content) { Toast.show('请输入设定内容'); return; }

      const record = {
        title,
        keywords,
        content,
        constant,
        characterIds: selectedCharIds,
        updatedAt: Date.now()
      };

      if (this._editingId) {
        record.id = this._editingId;
        await DB.put('worldbook', record);
        Toast.show('已保存修改');
      } else {
        await DB.put('worldbook', record);
        Toast.show('创建成功');
      }
      PageManager.goBack();
      this.render();
    });

    document.getElementById('wb-delete-btn')?.addEventListener('click', async () => {
      if (!this._editingId) return;
      if (!confirm('确定删除这条世界书设定？')) return;
      await DB.delete('worldbook', this._editingId);
      Toast.show('已删除');
      PageManager.goBack();
      this.render();
    });

    PageManager.navigateTo('worldbook-edit');
  },

  async exportJSON() {
    try {
      const [entries, allChars] = await Promise.all([
        DB.getAll('worldbook'),
        DB.getAll('characters')
      ]);

      if (!entries.length) {
        Toast.show('暂无设定可导出');
        return;
      }

      const charNameMap = {};
      allChars.forEach(c => { charNameMap[c.id] = c.name; });

      const payload = entries.map(e => {
        const boundIds = Array.isArray(e.characterIds) ? e.characterIds.map(Number) : [];
        const boundNames = boundIds.map(id => charNameMap[id]).filter(Boolean);
        return {
          title: e.title || '',
          keywords: this._parseKeywords(e.keywords),
          content: e.content || '',
          constant: !!e.constant,
          characterIds: boundIds,
          characterNames: boundNames
        };
      });

      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `worldbook-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.show(`已导出 ${payload.length} 条设定`);
    } catch (err) {
      Toast.show('导出失败');
    }
  },

  importJSON() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed)
          ? parsed
          : (Array.isArray(parsed?.entries) ? parsed.entries : (Array.isArray(parsed?.worldbook) ? parsed.worldbook : null));
        if (!list) {
          Toast.show('JSON 格式不正确，需要条目数组');
          return;
        }

        const allChars = await DB.getAll('characters');
        const charIdByName = {};
        allChars.forEach(c => { if (c.name) charIdByName[c.name.trim()] = c.id; });
        const existingCharIds = new Set(allChars.map(c => Number(c.id)));

        let imported = 0;
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const title = String(item.title || '').trim();
          const content = String(item.content || '').trim();
          if (!title && !content) continue;

          const resolvedIds = new Set();
          if (Array.isArray(item.characterIds)) {
            item.characterIds.forEach(id => {
              const numId = Number(id);
              if (existingCharIds.has(numId)) resolvedIds.add(numId);
            });
          }
          if (Array.isArray(item.characterNames)) {
            item.characterNames.forEach(name => {
              const targetId = charIdByName[String(name).trim()];
              if (targetId != null) resolvedIds.add(targetId);
            });
          }

          await DB.put('worldbook', {
            title: title || '未命名设定',
            keywords: this._parseKeywords(item.keywords),
            content,
            constant: !!item.constant,
            characterIds: Array.from(resolvedIds),
            updatedAt: Date.now()
          });
          imported++;
        }
        if (imported === 0) {
          Toast.show('未找到有效条目');
          return;
        }
        Toast.show(`已导入 ${imported} 条设定`);
        this.render();
      } catch (err) {
        Toast.show('导入失败，请检查 JSON 文件格式');
      }
    });
    input.click();
  }
};

// ===== ai_chat =====
const AIService = {
  _resolveEndpoint(raw) {
    let url = raw.trim();
    if (!url.includes('/chat/completions')) {
      url = url.replace(/\/+$/, '') + '/chat/completions';
    }
    if (window.location.protocol === 'https:' && url.startsWith('http://')) {
      url = url.replace('http://', 'https://');
    }
    return url;
  },

  async chat(character, history, userMessage, imageBlob = null) {
    const settings = await DB.get('settings', 'app_settings');
    if (!settings?.apiEndpoint || !settings?.apiKey) {
      throw new Error('请先配置 AI API');
    }

    const endpoint = this._resolveEndpoint(settings.apiEndpoint);

    const scanText = [
      ...history.slice(-6).map(m => m.type === 'image' ? '' : (m.content || m.text || '')),
      userMessage || ''
    ].join('\n');
    const wbContext = await Worldbook.buildContext(scanText, character);

    const messages = [
      { role: 'system', content: this._buildSystemPrompt(character) + wbContext },
      ...history.map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.type === 'image' ? '[图片]' : (m.content || m.text || '')
      })),
      { role: 'user', content: userMessage }
    ];

    if (imageBlob) {
      const base64 = await this._blobToBase64(imageBlob);
      messages[messages.length - 1].content = [
        { type: 'text', text: userMessage || '请描述这张图片' },
        { type: 'image_url', image_url: { url: base64 } }
      ];
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: settings.apiModel || 'gpt-3.5-turbo',
        messages,
        temperature: 0.8,
        max_tokens: 1000
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`API 错误 ${resp.status}: ${errText.slice(0,100)}`);
    }

    const data = await resp.json();
    const reply = data.choices?.[0]?.message?.content || '';
    if (!reply || !reply.trim()) {
      throw new Error('API返回了空内容，请检查模型名是否正确');
    }
    return reply;
  },

  _buildSystemPrompt(char) {
    const ocean = char.ocean || {};
    const OCEAN_LABELS = {
      O: { low:'保守传统', high:'开放探索' },
      C: { low:'随性自由', high:'严谨自律' },
      E: { low:'内向安静', high:'外向活泼' },
      A: { low:'理性冷静', high:'温暖共情' },
      N: { low:'情绪稳定', high:'情绪敏感' }
    };
    const oceanDesc = ['O','C','E','A','N'].map(k => {
      const v = ocean[k] || 5;
      const label = OCEAN_LABELS[k];
      return `${v < 5 ? label.low : label.high}`;
    }).join('，');

    if (char.customSettings?.promptOverride) {
      return char.customSettings.promptOverride
        .replace(/\{char\.name\}/g, char.name || '')
        .replace(/\{char\.gender\}/g, char.gender || '')
        .replace(/\{char\.age\}/g, char.age || '')
        .replace(/\{char\.relationship\}/g, char.relationship || '')
        .replace(/\{char\.personality\}/g, char.personality || '未设定')
        .replace(/\{char\.backstory\}/g, char.backstory || '未设定')
        .replace(/\{char\.speechStyle\}/g, char.speechStyle || '未设定')
        .replace(/\{char\.notes\}/g, char.notes || '无')
        .replace(/\{oceanDesc\}/g, oceanDesc);
    }

    return `你正在进行角色扮演。以下是你的角色设定，请严格按照设定回复：\n\n【基本信息】\n名称：${char.name}\n性别：${char.gender}\n年龄：${char.age}\n与用户的关系：${char.relationship}\n\n【性格特质】\n${char.personality || '未设定'}\n\n【性格五维(OCEAN)】\n${oceanDesc}\n\n【背景故事】\n${char.backstory || '未设定'}\n\n【说话风格】\n${char.speechStyle || '未设定'}\n\n【补充设定】\n${char.notes || '无'}\n\n请在回复时完全投入角色，不要跳出角色设定。使用自然的口语化语言。`;
  },

  async _blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
};

// ===== ai_textgen =====
AIService._generateText = async function(character, prompt) {
  const settings = await DB.get('settings', 'app_settings');
  if (!settings?.apiEndpoint || !settings?.apiKey) throw new Error('请先配置 AI API');
  const endpoint = this._resolveEndpoint(settings.apiEndpoint);
  const wbContext = await Worldbook.buildContext(prompt || '', character);
  const messages = [{ role: 'system', content: this._buildSystemPrompt(character) + wbContext }, { role: 'user', content: prompt }];
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${settings.apiKey}` },
    body: JSON.stringify({ model: settings.apiModel, messages, max_tokens: 200, temperature: 0.9 })
  });
  if (!resp.ok) throw new Error(`API 错误 ${resp.status}: ${await resp.text()}`);
  const data = await resp.json();
  return data.choices?.[0]?.message?.content || '';
};

/* ===== 聊天模块 ===== */
const Chat = {
  currentCharId: null,
  currentFilterGroup: 'all',

  init() {
    this.renderMessageList();
  },

  async renderGroupSlider() {
    const container = document.getElementById('category-slider');
    if (!container) return;
    const groups = await DB.getAll('groups');
    const chars = await DB.getAll('characters');

    let html = '';
    if (groups.length === 0) {
      html += `<span class="group-slider-item active" data-gid="all">全部</span>`;
    } else {
      html += `<span class="group-slider-item ${this.currentFilterGroup==='all'?'active':''}" data-gid="all">全部</span>`;
      groups.forEach(g => {
        const hasChars = chars.some(c => (c.groupIds || []).includes(g.id));
        if (hasChars) {
          html += `<span class="group-slider-item ${this.currentFilterGroup===g.id?'active':''}" data-gid="${g.id}">${g.name}</span>`;
        }
      });
    }
    container.innerHTML = html;

    container.querySelectorAll('.group-slider-item').forEach(item => {
      item.addEventListener('click', () => {
        const gid = item.dataset.gid;
        this.currentFilterGroup = gid === 'all' ? 'all' : Number(gid);
        this.renderMessageList();
      });
    });
  },

  async renderMessageList() {
    const container = document.getElementById('friend-capsule-list');
    if (!container) return;
    const chars = await DB.getAll('characters');
    const messages = await DB.getAll('messages');

    let filteredChars = chars;
    if (this.currentFilterGroup !== 'all') {
      filteredChars = chars.filter(c => (c.groupIds || []).includes(this.currentFilterGroup));
    }

    const latestByChar = {};
    messages.forEach(msg => {
      if (!latestByChar[msg.characterId] || msg.timestamp > latestByChar[msg.characterId].timestamp) {
        latestByChar[msg.characterId] = msg;
      }
    });

    const sorted = [...filteredChars].sort((a, b) => {
      const ma = latestByChar[a.id];
      const mb = latestByChar[b.id];
      if (ma && mb) return mb.timestamp - ma.timestamp;
      if (ma) return -1;
      if (mb) return 1;
      return 0;
    });

    if (sorted.length === 0) {
      container.innerHTML = '<div class="empty-state" style="padding:60px 0;">还没有角色，去发现页创建吧</div>';
      return;
    }

    container.innerHTML = sorted.map(c => {
      const msg = latestByChar[c.id];
      const avatarHTML = c.avatarBlob
        ? `<img src="${URL.createObjectURL(c.avatarBlob)}" alt="">`
        : `<svg class="icon" style="color:var(--text-tertiary);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
      const preview = msg ? (msg.type === 'image' ? '[图片]' : (msg.content || '').slice(0, 30)) : '点击开始聊天';
      const time = msg ? this._formatTime(msg.timestamp) : '';
      return `
        <div class="capsule-item" data-char-id="${c.id}">
          <div class="capsule-avatar">${avatarHTML}</div>
          <div class="capsule-info">
            <div class="capsule-name">${c.name || '未命名'}</div>
            <div class="capsule-preview">${preview}</div>
          </div>
          ${time ? `<div class="capsule-time">${time}</div>` : ''}
        </div>`;
    }).join('');

    container.querySelectorAll('.capsule-item').forEach(item => {
      item.addEventListener('click', () => {
        const charId = Number(item.dataset.charId);
        this.openConversation(charId);
      });
    });

    await this.renderGroupSlider();
  },

  async openConversation(charId) {
    const char = await DB.get('characters', charId);
    if (!char) { Toast.show('角色不存在'); return; }
    this.currentCharId = charId;

    const title = document.getElementById('conv-title');
    if (title) title.textContent = char.name || '聊天';

    await this.renderConversation(charId);
    PageManager.navigateTo('conversation');
  },

  async renderConversation(charId) {
    const container = document.getElementById('conv-messages');
    if (!container) return;
    const messages = await DB.getAllByIndex('messages', 'characterId', charId);
    messages.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    if (messages.length === 0) {
      container.innerHTML = '<div class="empty-state" style="padding:40px 0;">发送消息开始聊天</div>';
    } else {
      container.innerHTML = messages.map(m => {
        const isUser = m.role === 'user';
        const content = m.type === 'image'
          ? `<img src="${URL.createObjectURL(m.imageBlob)}" alt="">` + (m.content ? `<div style="margin-top:4px;">${this._escapeHTML(m.content)}</div>` : '')
          : this._escapeHTML(m.content || '');
        return `
          <div class="message-row ${isUser ? 'user' : 'assistant'}">
            <div class="message-bubble">${content}</div>
          </div>`;
      }).join('');
    }
    container.scrollTop = container.scrollHeight;
  },

  async sendTextMessage() {
    const input = document.getElementById('conv-input');
    const text = input.value.trim();
    if (!text || !this.currentCharId) return;
    input.value = '';

    const char = await DB.get('characters', this.currentCharId);
    if (!char) return;

    const userMsg = {
      characterId: this.currentCharId,
      role: 'user',
      content: text,
      type: 'text',
      timestamp: Date.now()
    };
    await DB.put('messages', userMsg);
    await this.renderConversation(this.currentCharId);

    const container = document.getElementById('conv-messages');
    const typingEl = document.createElement('div');
    typingEl.className = 'message-row assistant';
    typingEl.innerHTML = `<div class="message-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
    container.appendChild(typingEl);
    container.scrollTop = container.scrollHeight;

    try {
      const messages = await DB.getAllByIndex('messages', 'characterId', this.currentCharId);
      messages.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      const recentMessages = messages.slice(-20);

      const reply = await AIService.chat(char, recentMessages.slice(0, -1), text);

      const aiMsg = {
        characterId: this.currentCharId,
        role: 'assistant',
        content: reply,
        type: 'text',
        timestamp: Date.now()
      };
      await DB.put('messages', aiMsg);

      typingEl.remove();
      await this.renderConversation(this.currentCharId);
    } catch (err) {
      typingEl.remove();
      const detail = err.message || String(err);
      Log.error('Chat', `发送失败: ${detail}`, err);
      Toast.show(`发送失败: ${detail}`, 5000);
      await this.renderConversation(this.currentCharId);
    }
  },

  async sendImageMessage(file) {
    if (!this.currentCharId) return;
    const char = await DB.get('characters', this.currentCharId);
    if (!char) return;

    const buf = await file.arrayBuffer();
    const blob = new Blob([buf], { type: file.type });

    const userMsg = {
      characterId: this.currentCharId,
      role: 'user',
      content: '',
      type: 'image',
      imageBlob: blob,
      timestamp: Date.now()
    };
    await DB.put('messages', userMsg);
    await this.renderConversation(this.currentCharId);

    const container = document.getElementById('conv-messages');
    const typingEl = document.createElement('div');
    typingEl.className = 'message-row assistant';
    typingEl.innerHTML = `<div class="message-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
    container.appendChild(typingEl);
    container.scrollTop = container.scrollHeight;

    try {
      const messages = await DB.getAllByIndex('messages', 'characterId', this.currentCharId);
      messages.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      const reply = await AIService.chat(char, messages.slice(0, -1), '描述或回应这张图片', blob);

      const aiMsg = {
        characterId: this.currentCharId,
        role: 'assistant',
        content: reply,
        type: 'text',
        timestamp: Date.now()
      };
      await DB.put('messages', aiMsg);
      typingEl.remove();
      await this.renderConversation(this.currentCharId);
    } catch (err) {
      typingEl.remove();
      const msg = err.message.includes('VLM') || err.message.includes('vision')
        ? '当前模型不支持图片识别，请使用多模态模型（如 GPT-4o、Qwen-VL 等）'
        : `发送失败: ${err.message}`;
      Log.error('Chat', `图片发送失败: ${err.message}`, err);
      Toast.show(msg);
    }
  },

  _formatTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${d.getMonth()+1}/${d.getDate()}`;
  },

  _escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

// ===== data_io =====
const DataIO = {
  async exportData() {
    try {
      const data = {};
      for (const store of DB.STORES) {
        data[store] = await DB.getAll(store);
      }
      const json = JSON.stringify(data);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fakephone-backup-${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.show('数据导出成功');
    } catch (err) {
      Log.error('DataIO', '导出失败', err);
      Toast.show('导出失败');
    }
  },
  async importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        let count = 0;
        for (const store of DB.STORES) {
          if (data[store] && Array.isArray(data[store])) {
            for (const item of data[store]) {
              await DB.put(store, item);
              count++;
            }
          }
        }
        Toast.show(`导入完成，${count} 条记录`);
        Discover.init();
        Me.init();
        Settings.init();
      } catch (err) {
        Log.error('DataIO', '导入失败', err);
        Toast.show('导入失败，请检查文件格式');
      }
    });
    input.click();
  }
};

// ===== app_init =====
async function initApp() {
  const t0 = performance.now();
  Log.init();
  Log.info('APP', '===== 仿小手机 启动 =====');

  try {
    await DB.open();
    PageManager.init();
    LockScreen.init();
    Desktop.init();
    Settings.init();

    (async () => {
      const s = await DB.get('settings', 'app_settings');
      if (s?.wallpaper) Settings.applyWallpaper(s.wallpaper);
    })();

    Discover.init();
    Me.init();
    Chat.init();
    Toast.init();
    setupGlobalEvents();

    const elapsed = (performance.now() - t0).toFixed(1);
    Log.perf('APP', `初始化完成 (${elapsed}ms)`);
  } catch (err) {
    Log.error('APP', '初始化失败', err);
  }
}

// ===== app_toast =====
const Toast = {
  container: null,
  init() {
    this.container = document.getElementById('toast-container');
  },
  show(msg, duration = 2000) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    this.container.appendChild(el);
    void el.offsetWidth;
    el.classList.add('show');
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    }, duration);
  }
};

// ===== app_globalEvents =====
function setupGlobalEvents() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-back]');
    if (!btn) return;
    const target = btn.dataset.back;
    if (target === 'desktop') {
      PageManager.navigateTo('desktop', 'slide-in-up');
      PageManager.stack = ['lockscreen', 'desktop'];
    } else if (target === 'chat') {
      PageManager.navigateTo('chat', 'slide-in-up');
    } else if (target === 'chat-me') {
      PageManager.navigateTo('chat', 'slide-in-up');
      switchChatTab('me');
    } else if (target === 'settings') {
      PageManager.navigateTo('settings');
    } else if (target === 'go-back') {
      PageManager.goBack();
    } else if (target === 'chat-discover') {
      PageManager.navigateTo('chat', 'slide-in-up');
      switchChatTab('discover');
    } else if (target === 'conversation') {
      PageManager.navigateTo('chat', 'slide-in-up');
      Chat.renderMessageList();
    } else if (target === 'moments') {
      PageManager.navigateTo('moments');
    } else if (target === 'memories') {
      PageManager.navigateTo('memories');
      Memories.render();
    } else if (target === 'diary') {
      PageManager.navigateTo('diary');
      Diary.render();
    }
  });

  document.querySelectorAll('.tab-item').forEach(item => {
    item.addEventListener('click', () => {
      const tab = item.dataset.tab;
      switchChatTab(tab);
    });
  });

  // 桌面 App 图标导航处理
  document.querySelectorAll('.app-icon-item, .dock-item').forEach(item => {
    item.addEventListener('click', () => {
      const app = item.dataset.app;
      if (app === 'chat') {
        PageManager.navigateTo('chat', 'slide-in-up');
      } else if (app === 'settings') {
        PageManager.navigateTo('settings');
      } else if (app === 'worldbook') {
        PageManager.navigateTo('worldbook');
        Worldbook.render();
      } else if (app === 'memories') {
        PageManager.navigateTo('memories');
        Memories.render();
      }
    });
  });

  const convBackBtn = document.querySelector('#page-conversation [data-back]');
  if (convBackBtn) convBackBtn.dataset.back = 'conversation';

  const sendBtn = document.getElementById('conv-btn-send');
  if (sendBtn) sendBtn.addEventListener('click', () => Chat.sendTextMessage());

  const convInput = document.getElementById('conv-input');
  if (convInput) {
    convInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        Chat.sendTextMessage();
      }
    });
  }

  const imgBtn = document.getElementById('conv-btn-img');
  if (imgBtn) {
    imgBtn.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) Chat.sendImageMessage(file);
      });
      input.click();
    });
  }

  const postMomentBtn = document.getElementById('moments-post-btn');
  if (postMomentBtn) {
    postMomentBtn.addEventListener('click', () => Moments.openCompose());
  }

  const aiPostBtn = document.getElementById('moments-ai-post-btn');
  if (aiPostBtn) {
    aiPostBtn.addEventListener('click', () => Moments.aiCreatePost());
  }

  const friendSettingsBtn = document.getElementById('conv-friend-settings-btn');
  if (friendSettingsBtn) {
    friendSettingsBtn.addEventListener('click', () => {
      if (Chat.currentCharId) FriendSettings.open(Chat.currentCharId);
      else Toast.show('请先选择好友');
    });
  }

  const wbAddBtn = document.getElementById('wb-add-btn');
  if (wbAddBtn) {
    wbAddBtn.addEventListener('click', () => Worldbook.openEdit(null));
  }
}

function switchChatTab(tabName) {
  document.querySelectorAll('.chat-tab-content').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.tab-item').forEach(el => el.classList.remove('active'));

  const targetContent = document.getElementById(`tab-${tabName}`);
  if (targetContent) targetContent.classList.remove('hidden');

  const targetTab = document.querySelector(`.tab-item[data-tab="${tabName}"]`);
  if (targetTab) targetTab.classList.add('active');

  PageManager.setPreviousChatPage(tabName);
  PageManager.currentChatTab = tabName;
}

/* ===== 启动 ===== */
document.addEventListener('DOMContentLoaded', initApp);


/* ===== PRD 增量扩展层：保留原模块，追加通讯录 / 快捷创建 / 角色导入 ===== */
const PRDExtensions = {
  _escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  },
  async renderContacts(query = '') {
    const root = document.getElementById('contacts-list');
    if (!root || !DB.db) return;
    const chars = await DB.getAll('characters');
    const q = query.trim().toLocaleLowerCase();
    const filtered = chars.filter(c => !q || `${c.name || ''} ${c.notes || ''}`.toLocaleLowerCase().includes(q));
    filtered.sort((a,b) => (a.name || '').localeCompare(b.name || '', 'zh-CN'));
    if (!filtered.length) {
      root.innerHTML = '<div class="empty-state">没有匹配的联系人</div>';
      return;
    }
    root.innerHTML = filtered.map(c => {
      const avatar = c.avatarBlob ? `<img src="${URL.createObjectURL(c.avatarBlob)}" alt="">` : '<span>人</span>';
      return `<div class="contact-row" data-contact-id="${c.id}">
        <div class="contact-avatar">${avatar}</div>
        <div class="contact-meta"><div class="contact-name">${this._escape(c.name || '未命名')}</div>
        <div class="contact-note">${this._escape(c.notes || c.personality || c.backstory || '暂无备注')}</div></div>
        <div class="contact-actions"><button class="primary" data-contact-chat="${c.id}">发信息</button><button data-contact-moments="${c.id}">朋友圈</button></div>
      </div>`;
    }).join('');
    root.querySelectorAll('[data-contact-chat]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation(); Chat.openConversation(Number(btn.dataset.contactChat));
    }));
    root.querySelectorAll('[data-contact-moments]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const id = Number(btn.dataset.contactMoments);
      PageManager.navigateTo('moments'); Moments.render(id);
    }));
    root.querySelectorAll('.contact-row').forEach(row => row.addEventListener('click', () => {
      const id = Number(row.dataset.contactId);
      const char = filtered.find(item => item.id === id);
      if (!char) return;
      const sheet = document.getElementById('contact-quick-sheet') || this.makeSheet('contact-quick-sheet');
      sheet.querySelector('.app-action-sheet').innerHTML = `<div style="font-weight:600;padding:8px">${this._escape(char.name || '联系人')}</div><button data-quick-chat>发信息</button><button data-quick-moments>朋友圈</button><button class="cancel" data-sheet-close>取消</button>`;
      sheet.classList.remove('hidden');
      sheet.querySelector('[data-quick-chat]').onclick = () => { sheet.classList.add('hidden'); Chat.openConversation(id); };
      sheet.querySelector('[data-quick-moments]').onclick = () => { sheet.classList.add('hidden'); PageManager.navigateTo('moments'); Moments.render(id); };
      sheet.querySelector('[data-sheet-close]').onclick = () => sheet.classList.add('hidden');
    }));
  },
  makeSheet(id) {
    const el = document.createElement('div');
    el.id = id; el.className = 'app-action-overlay hidden';
    el.innerHTML = '<div class="app-action-sheet"></div>';
    el.addEventListener('click', e => { if (e.target === el) el.classList.add('hidden'); });
    document.body.appendChild(el); return el;
  },
  openAddMenu() {
    const sheet = document.getElementById('app-add-sheet') || this.makeSheet('app-add-sheet');
    sheet.querySelector('.app-action-sheet').innerHTML = '<button data-create>手动创建角色</button><button data-import>导入角色文件（JSON / TXT / DOCX）</button><button data-group>发起群聊（选择联系人）</button><button class="cancel" data-sheet-close>取消</button>';
    sheet.classList.remove('hidden');
    sheet.querySelector('[data-create]').onclick = () => {
      sheet.classList.add('hidden'); PageManager.navigateTo('character-create'); CharacterManager.renderCreateForm();
    };
    sheet.querySelector('[data-import]').onclick = () => { sheet.classList.add('hidden'); this.importCharacterFile(); };
    sheet.querySelector('[data-group]').onclick = () => {
      sheet.classList.add('hidden');
      Toast.show('群聊选择流程尚未接入会话数据模型，未创建空群聊');
    };
    sheet.querySelector('[data-sheet-close]').onclick = () => sheet.classList.add('hidden');
  },
  async importCharacterFile() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,.txt,.docx,application/json,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    input.onchange = async () => {
      const file = input.files?.[0]; if (!file) return;
      try {
        let data = {};
        const ext = file.name.split('.').pop().toLowerCase();
        if (ext === 'json') {
          const parsed = JSON.parse(await file.text());
          data = Array.isArray(parsed) ? parsed[0] : parsed;
          if (data.character) data = data.character;
        } else if (ext === 'txt') {
          const raw = await file.text();
          const fields = {name:'', notes:'', personality:''};
          const patterns = [
            ['name', /(?:姓名|名字|角色名|角色)\s*[:：]\s*(.+)/i],
            ['notes', /(?:备注)\s*[:：]\s*(.+)/i],
            ['personality', /(?:人设|性格|背景|prompt)\s*[:：]\s*([\s\S]+)/i]
          ];
          patterns.forEach(([key,re]) => { const m = raw.match(re); if (m) fields[key] = m[1].trim(); });
          if (!fields.name) { const first = raw.split(/\r?\n/).map(s=>s.trim()).find(Boolean) || ''; fields.name = first.slice(0,80); }
          if (!fields.personality) fields.personality = raw;
          data = fields;
        } else if (ext === 'docx') {
          throw new Error('当前版本尚未内置 DOCX 解压解析器；请先另存为 TXT 或 JSON，原文件不会被修改。');
        } else throw new Error('不支持的文件格式');
        const name = data.name || data.characterName || data.title || '';
        const prompt = data.personality || data.prompt || data.system_instruction || data.description || '';
        const notes = data.notes || data.remark || '';
        PageManager.navigateTo('character-create');
        await CharacterManager.renderCreateForm();
        const form = document.getElementById('character-create-form');
        if (form) {
          const set = (id, value) => { const node = form.querySelector('#'+id); if (node) node.value = value || ''; };
          set('form-name', name); set('form-notes', notes); set('form-personality', prompt);
          set('form-backstory', data.backstory || data.background || '');
          set('form-speech', data.speechStyle || data.speech_style || '');
          set('form-relationship', data.relationship || '');
        }
        Toast.show('解析完成，请校对后手动保存');
      } catch (err) {
        Log.error('CharacterImport', '角色文件导入失败', err);
        Toast.show(`导入失败：${err.message}`, 5000);
      }
    };
    input.click();
  }
};
const _originalSetupGlobalEvents = setupGlobalEvents;
setupGlobalEvents = function() {
  _originalSetupGlobalEvents();
  const addBtn = document.getElementById('chat-add-menu-btn');
  if (addBtn) addBtn.addEventListener('click', () => PRDExtensions.openAddMenu());
  const contactsAdd = document.getElementById('contacts-add-btn');
  if (contactsAdd) contactsAdd.addEventListener('click', () => PRDExtensions.openAddMenu());
  const newChar = document.getElementById('contacts-new-character');
  if (newChar) newChar.addEventListener('click', () => { PageManager.navigateTo('character-create'); CharacterManager.renderCreateForm(); });
  const search = document.getElementById('contacts-search');
  if (search) search.addEventListener('input', () => PRDExtensions.renderContacts(search.value));
};
const _originalSwitchChatTab = switchChatTab;
switchChatTab = function(tabName) {
  _originalSwitchChatTab(tabName);
  if (tabName === 'contacts') PRDExtensions.renderContacts(document.getElementById('contacts-search')?.value || '');
};
