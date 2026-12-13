/* prefs.js – applies the Appearance settings (larger text, reduce animation)
   on every page. Load it in <head> of each page. */
/* Device preferences: theme and accessibility */
(function () {
  'use strict';

  var KEY = 'appDeviceSettings';
  var root = document.documentElement;



  function settings() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function effectiveTheme(value) {
    if (value === 'dark' || value === 'light') return value;

    return window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function apply() {
    var p = settings();

    root.classList.toggle('ait-reduce-motion', !!p.reduceMotion);
    root.classList.toggle('ait-large-text', !!p.largeText);

    var theme = effectiveTheme(p.themeMode || 'light');
    root.setAttribute('data-theme', theme);




    var button = document.getElementById('theme-toggle');

    if (button) {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      );
      button.title = button.getAttribute('aria-label');
    }
  }

  function toggleTheme() {
    var p = settings();
    var current = effectiveTheme(p.themeMode || 'light');

    p.themeMode = current === 'dark' ? 'light' : 'dark';

    try {
      localStorage.setItem(KEY, JSON.stringify(p));
    } catch (e) {}

    apply();
  }

  apply();

  window.addEventListener('storage', function (e) {
    if (e.key === KEY) apply();
  });

  window.addEventListener('appPreferencesUpdated', apply);

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#theme-toggle')) {
      toggleTheme();
    }
  });

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', function () {
        if (settings().themeMode === 'system') apply();
      });
  }
})();