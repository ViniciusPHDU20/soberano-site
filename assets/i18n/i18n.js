(function () {
  'use strict';

  var STORAGE_KEY = 'soberano-lang';
  var SUPPORTED = [
    { code: 'en',    short: 'EN', label: 'English',        og: 'en_US' },
    { code: 'pt-BR', short: 'PT', label: 'Português (BR)', og: 'pt_BR' },
    { code: 'es',    short: 'ES', label: 'Español',        og: 'es_ES' },
    { code: 'ru',    short: 'RU', label: 'Русский',        og: 'ru_RU' },
    { code: 'zh-CN', short: 'ZH', label: '简体中文',        og: 'zh_CN' },
    { code: 'ja',    short: 'JA', label: '日本語',          og: 'ja_JP' },
    { code: 'de',    short: 'DE', label: 'Deutsch',        og: 'de_DE' },
    { code: 'fr',    short: 'FR', label: 'Français',       og: 'fr_FR' }
  ];

  var CODE_MAP = {};
  SUPPORTED.forEach(function (item) { CODE_MAP[item.code] = item; });

  function normalizeLang(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var s = raw.trim().toLowerCase().replace(/_/g, '-');
    if (s === 'pt' || s.indexOf('pt-') === 0) return 'pt-BR';
    if (s === 'en' || s.indexOf('en-') === 0) return 'en';
    if (s === 'es' || s.indexOf('es-') === 0) return 'es';
    if (s === 'ru' || s.indexOf('ru-') === 0) return 'ru';
    if (s === 'zh' || s.indexOf('zh-') === 0) return 'zh-CN';
    if (s === 'ja' || s.indexOf('ja-') === 0) return 'ja';
    if (s === 'de' || s.indexOf('de-') === 0) return 'de';
    if (s === 'fr' || s.indexOf('fr-') === 0) return 'fr';
    return null;
  }

  function detectInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = normalizeLang(params.get('lang'));
      if (q) return q;
    } catch (e) {}

    try {
      var saved = normalizeLang(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (e) {}

    var navList = [];
    if (Array.isArray(navigator.languages) && navigator.languages.length) {
      navList = navigator.languages;
    } else if (navigator.language) {
      navList = [navigator.language];
    }
    for (var i = 0; i < navList.length; i++) {
      var match = normalizeLang(navList[i]);
      if (match) return match;
    }
    return 'en';
  }

  var cache = {};
  var currentLang = normalizeLang(document.documentElement.getAttribute('data-lang')) || detectInitialLang();
  var currentDict = null;
  var listeners = [];

  function basePath() {
    return document.documentElement.getAttribute('data-i18n-base') || 'assets/i18n';
  }

  function markNoTranslate(root) {
    var scope = root || document;
    scope.querySelectorAll('.cmd, code, kbd, pre, .brand span, .foot-brand').forEach(function (el) {
      el.setAttribute('translate', 'no');
      if (!el.classList.contains('notranslate')) el.classList.add('notranslate');
    });
  }

  function loadDict(lang) {
    if (cache[lang]) return Promise.resolve(cache[lang]);
    var url = basePath().replace(/\/+$/, '') + '/' + lang + '.json?v=2.10.6b';
    return fetch(url, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        cache[lang] = json;
        return json;
      });
  }

  function t(key, fallback) {
    if (currentDict && Object.prototype.hasOwnProperty.call(currentDict, key)) {
      return currentDict[key];
    }
    return fallback !== undefined ? fallback : '';
  }

  function applyDict(lang, dict) {
    currentLang = lang;
    currentDict = dict;
    var info = CODE_MAP[lang] || CODE_MAP.en;

    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('data-lang', lang);

    var titleKey = document.documentElement.getAttribute('data-i18n-title');
    if (titleKey && dict[titleKey]) document.title = dict[titleKey];

    var descKey = document.documentElement.getAttribute('data-i18n-desc');
    if (descKey && dict[descKey]) {
      var metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', dict[descKey]);
      var ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', dict[descKey]);
    }
    if (titleKey && dict[titleKey]) {
      var ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', dict[titleKey]);
      var twTitle = document.querySelector('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute('content', dict[titleKey]);
    }
    var ogLoc = document.querySelector('meta[property="og:locale"]');
    if (ogLoc) ogLoc.setAttribute('content', info.og);

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        el.textContent = dict[key];
      }
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        el.innerHTML = dict[key];
        markNoTranslate(el);
      }
    });

    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      var spec = el.getAttribute('data-i18n-attr');
      if (!spec) return;
      spec.split(',').forEach(function (pair) {
        var idx = pair.indexOf(':');
        if (idx <= 0) return;
        var attr = pair.slice(0, idx).trim();
        var key = pair.slice(idx + 1).trim();
        if (attr && Object.prototype.hasOwnProperty.call(dict, key)) {
          el.setAttribute(attr, dict[key]);
        }
      });
    });

    updateSwitcherUI(lang);
    markNoTranslate(document);

    listeners.forEach(function (fn) {
      try { fn(lang, dict); } catch (e) {}
    });
    window.dispatchEvent(new CustomEvent('soberano:lang', { detail: { lang: lang } }));
    document.documentElement.removeAttribute('data-i18n-pending');
  }

  function updateSwitcherUI(lang) {
    var info = CODE_MAP[lang] || CODE_MAP.en;
    document.querySelectorAll('.lang-switch').forEach(function (wrap) {
      var codeEl = wrap.querySelector('.lang-code');
      if (codeEl) codeEl.textContent = info.short;
      var btn = wrap.querySelector('.lang-btn');
      if (btn && currentDict && currentDict['ui.lang_label']) {
        btn.setAttribute('aria-label', currentDict['ui.lang_label'] + ': ' + info.label);
        btn.setAttribute('title', currentDict['ui.lang_label'] + ': ' + info.label);
      }
      wrap.querySelectorAll('.lang-opt[data-set-lang]').forEach(function (opt) {
        var active = opt.getAttribute('data-set-lang') === lang;
        opt.classList.toggle('active', active);
        opt.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    });
  }

  function setLang(rawLang, opts) {
    var lang = normalizeLang(rawLang) || 'en';
    if (!opts || opts.persist !== false) {
      try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
      try {
        var url = new URL(window.location.href);
        if (url.searchParams.has('lang')) {
          url.searchParams.delete('lang');
          window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        }
      } catch (e) {}
    }
    return loadDict(lang)
      .then(function (dict) {
        applyDict(lang, dict);
        return lang;
      })
      .catch(function () {
        document.documentElement.removeAttribute('data-i18n-pending');
        return currentLang;
      });
  }

  function wireSwitcher() {
    document.querySelectorAll('.lang-switch').forEach(function (wrap) {
      var btn = wrap.querySelector('.lang-btn');
      var menu = wrap.querySelector('.lang-menu');
      if (!btn || !menu) return;

      function setOpen(open) {
        wrap.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        menu.hidden = !open;
      }

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var next = !wrap.classList.contains('open');
        document.querySelectorAll('.lang-switch.open').forEach(function (other) {
          if (other !== wrap) {
            other.classList.remove('open');
            var ob = other.querySelector('.lang-btn');
            if (ob) ob.setAttribute('aria-expanded', 'false');
            var om = other.querySelector('.lang-menu');
            if (om) om.hidden = true;
          }
        });
        setOpen(next);
      });

      menu.querySelectorAll('.lang-opt[data-set-lang]').forEach(function (opt) {
        opt.addEventListener('click', function (e) {
          e.stopPropagation();
          setOpen(false);
          setLang(opt.getAttribute('data-set-lang'));
        });
      });

      document.addEventListener('click', function (e) {
        if (!wrap.contains(e.target)) setOpen(false);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && wrap.classList.contains('open')) {
          setOpen(false);
          btn.focus();
        }
      });
    });
    updateSwitcherUI(currentLang);
  }

  window.SoberanoI18n = {
    SUPPORTED: SUPPORTED,
    normalizeLang: normalizeLang,
    getLang: function () { return currentLang; },
    setLang: setLang,
    t: t,
    onChange: function (fn) {
      if (typeof fn === 'function') {
        listeners.push(fn);
        if (currentDict) {
          try { fn(currentLang, currentDict); } catch (e) {}
        }
      }
    }
  };

  window.addEventListener('storage', function (e) {
    if (e.key !== STORAGE_KEY) return;
    var next = normalizeLang(e.newValue);
    if (next && next !== currentLang) setLang(next, { persist: false });
  });

  function init() {
    wireSwitcher();
    markNoTranslate(document);
    var failsafe = setTimeout(function () {
      document.documentElement.removeAttribute('data-i18n-pending');
    }, 400);

    // Persist ?lang= override if explicitly supplied in URL
    var persistInit = false;
    try {
      var q = new URLSearchParams(window.location.search).get('lang');
      if (normalizeLang(q)) persistInit = true;
    } catch (e) {}

    loadDict(currentLang)
      .then(function (dict) {
        clearTimeout(failsafe);
        if (persistInit) {
          try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (e) {}
        }
        applyDict(currentLang, dict);
      })
      .catch(function () {
        clearTimeout(failsafe);
        document.documentElement.removeAttribute('data-i18n-pending');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
