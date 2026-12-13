

(function () {
  'use strict';
  var APP_VERSION = '1.0';           // change here when you release a new version

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ================================================================= storage */
  /* ================================================================= storage */


  var DEF = {
    base: {
      keyword: '', location: '', field: '', source: 'all',
      pageSize: '20', sort: 'default', notifications: false
    },
    ext: {
      year: '', autoSearch: false, appStatus: 'applied',
      appToday: true, appDeadline: '0',
      reduceMotion: false, largeText: false
    },
    v2: {
      themeMode: 'light', language: 'en',
      dateFormat: 'DD.MM.YYYY', currency: 'EUR',
      deadlineReminders: true, reminderDays: '3',
      followUpDays: '14', startPage: 'home',
      weeklyGoal: '5', density: 'comfortable',
      confirmDelete: true
    }
  };

  var PREFS = {
    base: Object.assign({}, DEF.base),
    ext: {
      year: DEF.ext.year,
      autoSearch: DEF.ext.autoSearch,
      appStatus: DEF.ext.appStatus,
      appToday: DEF.ext.appToday,
      appDeadline: DEF.ext.appDeadline
    },
    v2: {
      language: DEF.v2.language,
      dateFormat: DEF.v2.dateFormat,
      currency: DEF.v2.currency,
      deadlineReminders: DEF.v2.deadlineReminders,
      reminderDays: DEF.v2.reminderDays,
      followUpDays: DEF.v2.followUpDays,
      startPage: DEF.v2.startPage,
      weeklyGoal: DEF.v2.weeklyGoal,
      density: DEF.v2.density,
      confirmDelete: DEF.v2.confirmDelete
    }
  };

  var DEVICE_KEY = 'appDeviceSettings';

  function deviceSettings() {
    try {
      return JSON.parse(localStorage.getItem(DEVICE_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function read(s) {
    var result = Object.assign({}, DEF[s], PREFS[s]);
    var device = deviceSettings();

    if (s === 'ext') {
      result.reduceMotion = !!device.reduceMotion;
      result.largeText = !!device.largeText;
    }

    if (s === 'v2') {
      result.themeMode = device.themeMode || 'light';
    }

    return result;
  }

  var savedTimer;
  var preferenceSaveQueue = Promise.resolve();

  function flag(text, cls) {
    var el = $('saved');
    if (!el) return;
    el.textContent = text;
    el.className = 'saved ' + (cls || '');
    clearTimeout(savedTimer);
  }

  function savePreferences() {
    preferenceSaveQueue = preferenceSaveQueue.then(async function () {
      var response = await fetch('/api/preferences', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(PREFS)
      });

      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }

      var result = await response.json();
      if (!result.success) throw new Error('Save failed');

      var d = new Date();
      flag('Saved ' + pad(d.getHours()) + ':' + pad(d.getMinutes()), 'ok');
      window.dispatchEvent(new Event('appPreferencesUpdated'));
    }).catch(function (error) {
      console.error('Preferences save failed:', error);
      flag('Could not save', 'err');
      toast('Settings could not be saved to your account.', 'err');
    });

    return preferenceSaveQueue;
  }

  function write(s, k, v) {
    if (
      (s === 'ext' && (k === 'largeText' || k === 'reduceMotion')) ||
      (s === 'v2' && k === 'themeMode')
    ) {
      var device = deviceSettings();
      device[k] = v;

      try {
        localStorage.setItem(DEVICE_KEY, JSON.stringify(device));
      } catch (e) {
        flag('Could not save', 'err');
        toast('Your browser blocked device settings storage.', 'err');
        return false;
      }
    } else {
      if (!Object.hasOwn(PREFS[s], k)) return false;
      PREFS[s][k] = v;
      savePreferences();
    }

    var d = new Date();
    flag('Saving...', '');
    return true;
  }
  var toastTimer;
  function toast(msg, kind) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast show ' + (kind || '');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = 'toast'; }, 3200);
  }
  function confirmAsk(text) { return read('v2').confirmDelete ? window.confirm(text) : true; }

  /* ================================================================= sections */

var SECTIONS = [
  { id: 'account', icon: 'user-round', t: 'Account Settings', d: 'Your profile, password and sign-in.' },
  { id: 'jobs', icon: 'briefcase-business', t: 'Job Preferences', d: 'What the job search starts with.', reset: true },
  { id: 'notify', icon: 'bell', t: 'Notification Settings', d: 'Alerts and reminders.', reset: true },
  { id: 'apps', icon: 'file-text', t: 'Application Settings', d: 'Defaults when you add an application.', reset: true },
  { id: 'look', icon: 'palette', t: 'Appearance Settings', d: 'Theme, language, date and currency.', reset: true },
  { id: 'data', icon: 'shield-check', t: 'Data & Privacy', d: 'Backups, cleaning up and what is stored.' },
  { id: 'work', icon: 'target', t: 'Productivity Settings', d: 'Start page, goals and how lists behave.', reset: true },
  { id: 'about', icon: 'info', t: 'About App', d: 'Version, data sources and reset.' }
];

//  ////////// ADD ICONS ///

function getSectionIcon(name) {
  var paths = {
    'user-round': '<circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    'briefcase-business': '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    'bell': '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    'palette': '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 22a10 10 0 1 1 10-10c0 1.7-1.3 3-3 3h-2a2 2 0 0 0-2 2c0 1.7-1.3 5-3 5z"/>',
    'shield-check': '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',
    'target': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'
  };

  return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] || paths.info) +
    '</svg>';
}


  var thisYear = new Date().getFullYear();
  var YEARS = [['', 'All start years']].concat([0, 1, 2].map(function (i) { return [String(thisYear + i), String(thisYear + i)]; }));
  var ROWS = {
    jobs: [
      { s: 'base', k: 'keyword', t: 'text', l: 'Default keyword', h: 'Filled in automatically when you open the tracker.', ph: 'e.g. Fachinformatiker',
        chips: ['Fachinformatiker', 'IT-Systemelektroniker', 'Informatikkaufmann', 'Softwareentwickler', 'Cybersecurity'] },
      { s: 'base', k: 'location', t: 'text', l: 'Default location', h: 'City or region.', ph: 'e.g. Berlin', list: 'cities' },
      { s: 'base', k: 'field', t: 'select', l: 'IT field', o: [['', 'All IT fields'], ['Anwendungsentwicklung'], ['Systemintegration'], ['IT-System-Elektroniker'], ['Daten- und Prozessanalyse'], ['Digitale Vernetzung'], ['Digitalisierungsmanagement']] },
      { s: 'ext', k: 'year', t: 'select', l: 'Training start year', o: YEARS },
      { s: 'base', k: 'source', t: 'select', l: 'Job source', o: [['all', 'All sources'], ['BA', 'Bundesagentur für Arbeit'], ['AUSBILDUNG', 'Ausbildungssuche']] },
      { s: 'base', k: 'pageSize', t: 'select', l: 'Jobs per request', h: 'More jobs per request means a slower first load.', o: [['10', '10 jobs'], ['20', '20 jobs'], ['50', '50 jobs']] },
      { s: 'base', k: 'sort', t: 'select', l: 'Sort order', o: [['default', 'Default'], ['newest', 'Newest published'], ['oldest', 'Oldest published'], ['start-date', 'Earliest start date']] },
      { s: 'ext', k: 'autoSearch', t: 'toggle', l: 'Search automatically on start', h: 'Runs the default search as soon as the tracker opens.' }
    ],
    notify: [
      { s: 'base', k: 'notifications', t: 'toggle', l: 'Job alert notifications', h: 'Tell me about new jobs that match my alerts.' },
      { s: 'v2', k: 'deadlineReminders', t: 'toggle', l: 'Deadline reminders', h: 'Remind me before an application deadline.' },
      { s: 'v2', k: 'reminderDays', t: 'select', l: 'Remind me', o: [['1', '1 day before'], ['3', '3 days before'], ['7', '7 days before'], ['14', '14 days before']] }
    ],
    apps: [
      { s: 'ext', k: 'appStatus', t: 'select', l: 'Default status', h: 'Status of a new application.', o: [['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['rejected', 'Rejected']] },
      { s: 'ext', k: 'appToday', t: 'toggle', l: 'Use today as "Date applied"', h: 'Pre-fills the date when you open the form.' },
      { s: 'ext', k: 'appDeadline', t: 'select', l: 'Suggested deadline', h: 'Pre-fills the deadline or follow-up date.', o: [['0', 'No suggestion'], ['7', 'In 7 days'], ['14', 'In 14 days'], ['30', 'In 30 days'], ['60', 'In 60 days']] },
      { s: 'v2', k: 'followUpDays', t: 'select', l: 'Follow up after', h: 'How long to wait for a reply before you write again.', o: [['7', '7 days'], ['14', '14 days'], ['21', '21 days'], ['0', 'Do not suggest']] }
    ],
    look: [
      { s: 'v2', k: 'language', t: 'select', l: 'Language', h: 'Interface language.', o: [['en', 'English'], ['de', 'Deutsch'], ['es', 'Español'], ['fr', 'Français'], ['tr', 'Türkçe'], ['ar', 'العربية'], ['ur', 'اردو'], ['hi', 'हिन्दी']] },
      { s: 'v2', k: 'dateFormat', t: 'select', l: 'Date format', o: [['DD.MM.YYYY', 'DD.MM.YYYY (German)'], ['DD/MM/YYYY', 'DD/MM/YYYY'], ['MM/DD/YYYY', 'MM/DD/YYYY'], ['YYYY-MM-DD', 'YYYY-MM-DD (ISO)']] },
      { s: 'v2', k: 'currency', t: 'select', l: 'Currency', h: 'Used for training pay and salaries.', o: [['EUR', 'Euro (EUR)'], ['USD', 'US dollar (USD)'], ['GBP', 'Pound (GBP)'], ['CHF', 'Swiss franc (CHF)'], ['TRY', 'Turkish lira (TRY)'], ['PKR', 'Pakistani rupee (PKR)'], ['INR', 'Indian rupee (INR)']] },
      { s: 'ext', k: 'largeText', t: 'toggle', l: 'Larger text', h: 'Makes everything about 10% bigger.' },
      { s: 'ext', k: 'reduceMotion', t: 'toggle', l: 'Reduce animation', h: 'Turns off transitions and movement.' }
    ],
    work: [
      { s: 'v2', k: 'startPage', t: 'select', l: 'Open the tracker on', o: [['home', 'Home'], ['jobs', 'Find jobs'], ['applications', 'My applications'], ['deadlines', 'Deadlines']] },
      { s: 'v2', k: 'weeklyGoal', t: 'number', l: 'Weekly application goal', h: 'How many applications you want to send each week.', min: 0, max: 50 },
      { s: 'v2', k: 'density', t: 'select', l: 'List density', h: 'Compact shows more rows on the screen.', o: [['comfortable', 'Comfortable'], ['compact', 'Compact']] },
      { s: 'v2', k: 'confirmDelete', t: 'toggle', l: 'Ask before deleting', h: 'Show a confirmation before data is removed.' }
    ]
  };

  function ctl(r) {
    var v = read(r.s)[r.k], id = 'c-' + r.s + '-' + r.k, at = ' id="' + id + '" data-s="' + r.s + '" data-k="' + r.k + '"';
    if (r.t === 'toggle') return '<label class="sw"><input type="checkbox"' + at + (v ? ' checked' : '') + '><i></i></label>';
    if (r.t === 'select') return '<select' + at + '>' + r.o.map(function (o) { var val = o[0], lab = o[1] || o[0]; return '<option value="' + esc(val) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(lab) + '</option>'; }).join('') + '</select>';
    if (r.t === 'number') return '<input type="number"' + at + ' value="' + esc(v) + '" min="' + r.min + '" max="' + r.max + '">';
    return '<input type="text"' + at + ' value="' + esc(v) + '"' + (r.ph ? ' placeholder="' + esc(r.ph) + '"' : '') + (r.list ? ' list="' + r.list + '"' : '') + ' autocomplete="off">';
  }
  function rowHtml(r) {
    var chips = r.chips ? '<div class="chips">' + r.chips.map(function (c) { return '<button type="button" class="chip" data-chip="' + esc(c) + '" data-target="c-' + r.s + '-' + r.k + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '';
    return '<div class="srow" data-find="' + esc((r.l + ' ' + (r.h || '')).toLowerCase()) + '"><div class="stext"><label for="c-' + r.s + '-' + r.k + '">' + esc(r.l) + '</label>' + (r.h ? '<p>' + esc(r.h) + '</p>' : '') + chips + '</div><div class="sctl">' + ctl(r) + '</div></div>';
  }
  function block(find, html, extra) { return '<div class="sblock ' + (extra || '') + '" data-find="' + esc(find.toLowerCase()) + '">' + html + '</div>'; }

  /* ---------- appearance extras ---------- */
  var THEMES = [['light', 'Light', 'Always light', 'l'], ['dark', 'Dark', 'Always dark', 'd'], ['system', 'System default', 'Follows your device', 's']];
  function themeBlock() {
    var cur = read('v2').themeMode;
    return block('theme light mode dark mode system default appearance', '<h3>Theme</h3><div class="themes" role="radiogroup" aria-label="Theme">' + THEMES.map(function (t) {
      return '<button type="button" class="theme" role="radio" aria-checked="' + (cur === t[0]) + '" data-theme-pick="' + t[0] + '"><div class="mini ' + t[3] + '"><i></i><i></i><i></i></div><b>' + t[1] + '</b><small>' + t[2] + '</small></button>';
    }).join('') + '</div>');
  }
  var LOCALE = { en: 'en-GB', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', tr: 'tr-TR', ar: 'ar', ur: 'ur-PK', hi: 'hi-IN' };
  function fmtDate(d, f) {
    var map = { DD: pad(d.getDate()), MM: pad(d.getMonth() + 1), YYYY: d.getFullYear() };
    return f.replace(/DD|MM|YYYY/g, function (m) { return map[m]; });
  }
  function previewHtml() {
    var v = read('v2'), d = new Date(), money;
d.setDate(d.getDate() + 14);
    try { money = new Intl.NumberFormat(LOCALE[v.language] || 'en-GB', { style: 'currency', currency: v.currency }).format(1050.5); } catch (e) { money = '1050.50 ' + v.currency; }
    return '<div class="preview"><div><small>Application deadline</small><b>' + esc(fmtDate(d, v.dateFormat)) + '</b></div><div><small>Training pay per month</small><b>' + esc(money) + '</b></div></div>';
  }
  function refreshPreview() { var p = $('preview-box'); if (p) p.innerHTML = '<h3>Preview</h3>' + previewHtml(); }

  /* ---------- theme ---------- */
  var mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function applyTheme() {
    var m = read('v2').themeMode;
    var dark = m === 'dark' || (m === 'system' && mql && mql.matches);
    var r = dark ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', r);
    document.body.setAttribute('data-theme', r);

    document.querySelectorAll('[data-theme-pick]').forEach(function (b) {
      b.setAttribute(
        'aria-checked',
        b.getAttribute('data-theme-pick') === m ? 'true' : 'false'
      );
    });
  }

    function applyA11y() {
    var device = {};

    try {
      device = JSON.parse(localStorage.getItem(DEVICE_KEY) || '{}') || {};
    } catch (e) {
      device = {};
    }

    document.documentElement.classList.toggle(
      'ait-large-text',
      !!device.largeText
    );

    document.documentElement.classList.toggle(
      'ait-reduce-motion',
      !!device.reduceMotion
    );
  }

  /* ================================================================= account */
  function accountHtml() {
    var u = window.AuthTracker && AuthTracker.getUser && AuthTracker.getUser();
    if (!u) return block('account profile password sign in', '<p class="note">You are not signed in on this page. <a href="login.html">Sign in</a> to manage your account.</p>');
    return block('profile name email display name',
      '<div class="sub"><h3>Profile</h3><div class="two"><label class="f">Display name<input id="acc-name" type="text" value="' + esc(u.name) + '" autocomplete="name"></label><label class="f">Email<input type="email" value="' + esc(u.email) + '" readonly></label></div><div class="btns no-top-margin"><button class="btn" type="button" id="acc-name-save">Update name</button></div></div>' +
      '<div class="sub"><h3>Change password</h3><div class="two"><label class="f">Current password<input id="pw-cur" type="password" autocomplete="current-password"></label><label class="f">New password<input id="pw-new" type="password" autocomplete="new-password"></label></div><p class="note">At least 12 bytes. Your password is securely hashed on the server.</p><div class="btns"><button class="btn" type="button" id="pw-save">Change password</button></div></div>' +
      '<div class="sub"><h3>Session</h3><div class="btns no-top-margin"><button class="btn" type="button" id="acc-logout">Log out</button></div></div>') +
      block('delete account password', '<h3>Delete account</h3><p class="t">Permanently deletes your account and its associated applications, profile and saved account data. This cannot be undone.</p><div class="two"><label class="f">Confirm with your password<input id="del-pw" type="password" autocomplete="current-password"></label></div><div class="btns no-top-margin"><button class="btn danger" type="button" id="acc-delete">Delete my account</button></div>', 'danger-zone');
  }
  function accountEvents() {
    var A = window.AuthTracker; if (!A || !A.getUser || !A.getUser()) return;
    $('acc-name-save').onclick = function () {
  var n = $('acc-name').value.trim();
  if (n.length < 2 || n.length > 80) {
    return toast('Name must be between 2 and 80 characters.', 'err');
  }

  A.updateName(n).then(function (result) {
    toast(
      result.ok ? 'Name updated.' : (result.error || 'Could not update your name.'),
      result.ok ? 'ok' : 'err'
    );
  });
};
    $('pw-save').onclick = function () {
      var c = $('pw-cur').value, n = $('pw-new').value; if (!c || !n) return toast('Enter your current and new password.', 'err');
      A.changePassword(c, n).then(function (r) { if (r.ok) { $('pw-cur').value = ''; $('pw-new').value = ''; toast('Password changed.', 'ok'); } else toast(r.error || 'Could not change the password.', 'err'); });
    };
    $('acc-logout').onclick = function () { A.logout(); };
    $('acc-delete').onclick = function () {
      var pw = $('del-pw').value; if (!pw) return toast('Enter your password to delete your account.', 'err');
      if (!window.confirm('Delete your account? This cannot be undone.')) return;
      A.deleteAccount(pw).then(function (r) { if (!r.ok) toast(r.error || 'Could not delete the account.', 'err'); });
    };
  }

  /* ================================================================= notifications */
  function notifyHtml() {
    return block('browser notifications permission allow test', '<h3>Browser notifications</h3><p class="state" id="n-state">Checking...</p><div class="btns"><button class="btn" type="button" id="n-allow">Allow notifications</button><button class="btn" type="button" id="n-test">Send test</button></div>');
  }
  function notifyState() {
    var s = $('n-state'); if (!s) return;
    if (!('Notification' in window)) { s.textContent = 'Your browser does not support notifications.'; $('n-allow').disabled = $('n-test').disabled = true; return; }
    var p = Notification.permission;
    s.textContent = p === 'granted' ? 'Allowed in this browser.' : p === 'denied' ? 'Blocked. Allow them in your browser\'s site settings.' : 'Not allowed yet.';
    $('n-allow').disabled = p !== 'default'; $('n-test').disabled = p !== 'granted';
  }
  function notifyEvents() {
    if (!$('n-allow')) return;
    $('n-allow').onclick = function () { try { Promise.resolve(Notification.requestPermission()).then(notifyState); } catch (e) {} };
    $('n-test').onclick = function () { if (Notification.permission === 'granted') new Notification('Ausbildung Tracker', { body: 'Notifications are working.' }); };
    notifyState();
  }

  /* ================================================================= data & privacy */
  var CLEARABLE = [
  ['recentSearches', 'Search history'],
  ['recentlyViewedJobs', 'Recently viewed jobs'],
  ['seenJobIds', 'Seen job history'],
  ['savedJobs', 'Saved jobs'],
  ['jobAlerts', 'Job alerts'],
  ['trackerNotifications', 'Notifications']
];
  // function count(key) { try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0); } catch (e) { return 0; } }
  function dataKeys() { var k = []; for (var i = 0; i < localStorage.length; i++) { var n = localStorage.key(i); if (n && n.indexOf('ait_') !== 0) k.push(n); } return k; }
  function dataHtml() {
    return block('storage backup restore download', '<h3>Backup and restore</h3><p class="t" id="d-sum"></p><div class="btns no-top-margin"><button class="btn" type="button" id="d-export">Download backup</button><button class="btn" type="button" id="d-import">Restore from file</button><input type="file" id="d-file" accept=".json,application/json" hidden></div>') +
      block('clear history saved jobs alerts notifications', '<h3>Clean up</h3><ul class="list" id="d-list"></ul>') +
      block('privacy what is stored', '<h3>Privacy</h3><p class="note">Account data—including applications, saved jobs, search history, readiness checklists, CV documents, assistant profiles, alerts and preferences—is stored on the tracker server and associated with your account. Your password is stored as a secure Argon2id hash, never as plain text, and is excluded from backups. Some interface settings may remain in this browser.</p>') +
      block('delete all tracker data wipe', '<h3>Delete all tracker data</h3><p class="t">Permanently deletes all tracker data associated with your account, including applications, saved jobs, activity history, preferences, readiness checklists and CV data. Your account, password and login session remain active. Download a backup first. Type <b>DELETE</b> to confirm.</p><div class="two"><label class="f">Confirmation<input id="d-confirm" type="text" placeholder="DELETE" autocomplete="off"></label></div><div class="btns no-top-margin"><button class="btn danger" type="button" id="d-wipe">Delete all data</button></div>', 'danger-zone');
  }



async function dataRefresh() {
   if ($('d-sum')) {
    $('d-sum').textContent =
      'Your account backup includes your server-stored tracker data.';
  }

var serverCollections = {
  recentSearches: { endpoint: '/api/recent-searches', field: 'searches' },
  recentlyViewedJobs: { endpoint: '/api/recently-viewed', field: 'jobs' },
  seenJobIds: { endpoint: '/api/seen-jobs', field: 'jobIds' },
  savedJobs: { endpoint: '/api/saved-jobs', field: 'savedJobs' },
  jobAlerts: { endpoint: '/api/job-alerts', field: 'alerts' },
  trackerNotifications: { endpoint: '/api/notifications', field: 'notifications' }
};

  if ($('d-list')) {
    $('d-list').innerHTML = CLEARABLE.map(function (c) {
      var isServer = !!serverCollections[c[0]];
            var n = null;

      return '<li><span>' + c[1] +
        ' <small id="count-' + c[0] + '">' +
        (isServer ? 'loading…' : '(' + n + ')') +
        '</small></span><button class="btn" type="button" data-clear="' +
        c[0] + '" data-label="' + c[1] + '"' +
        (isServer || n ? '' : ' disabled') +
        '>Clear</button></li>';
    }).join('');
  }

  await Promise.all(
    Object.keys(serverCollections).map(async function (key) {
      var config = serverCollections[key];

      try {
        var response = await fetch(config.endpoint, {
          credentials: 'same-origin'
        });

        if (!response.ok) {
          throw new Error('Could not load ' + key + '.');
        }

        var result = await response.json();
        var items = result[config.field];
        if (!Array.isArray(items)) {
          throw new Error('Invalid ' + key + ' response.');
        }

        var countElement = $('count-' + key);
        var clearButton = document.querySelector('[data-clear="' + key + '"]');

        if (countElement) countElement.textContent = '(' + items.length + ')';
        if (clearButton) clearButton.disabled = items.length === 0;
      } catch (error) {
        console.error('Settings count error (' + key + '):', error);

        var countElement = $('count-' + key);
        var clearButton = document.querySelector('[data-clear="' + key + '"]');

        if (countElement) countElement.textContent = '(unavailable)';
        if (clearButton) clearButton.disabled = true;
      }
    })
  );
}


  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dataEvents() {
    if (!$('d-export')) return;
        $('d-export').onclick = async function () {
      try {
        var response = await fetch('/api/backup');

        if (!response.ok) {
          throw new Error('Backup export failed: HTTP ' + response.status);
        }

        var backup = await response.json();

        var blob = new Blob(
          [JSON.stringify(backup, null, 2)],
          { type: 'application/json' }
        );

        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'ausbildung-tracker-backup-' + today() + '.json';

        document.body.appendChild(a);
        a.click();
        a.remove();

        setTimeout(function () {
          URL.revokeObjectURL(a.href);
        }, 1000);

        toast('Account backup downloaded.', 'ok');

      } catch (error) {
        console.error('Backup export error:', error);
        toast('Could not download account backup.', 'err');
      }
    };

    $('d-import').onclick = function () {
      $('d-file').click();
    };

    $('d-file').onchange = function () {
      var file = this.files && this.files[0];
      var input = this;

      if (!file) return;

      if (file.size > 10 * 1024 * 1024) {
        toast('Backup file exceeds the 10 MB limit.', 'err');
        input.value = '';
        return;
      }

      var reader = new FileReader();

      reader.onload = async function () {
        try {
          var backup = JSON.parse(reader.result);

          var validationResponse = await fetch('/api/backup/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(backup)
          });

          var validation = await validationResponse.json();

          if (!validationResponse.ok || !validation.valid) {
            throw new Error(validation.error || 'Backup validation failed.');
          }

          var counts = validation.counts;

          var summary = [
            'Applications: ' + counts.applications,
            'Saved jobs: ' + counts.savedJobs,
            'Comparison jobs: ' + counts.comparisonJobs,
            'Recently viewed: ' + counts.recentlyViewed,
            'Seen jobs: ' + counts.seenJobs,
            'Job alerts: ' + counts.alerts,
            'Notifications: ' + counts.notifications
          ].join('\n');

          var confirmed = window.confirm(
            'This backup passed validation.\n\n' +
            summary +
            '\n\nRestoring will REPLACE all existing tracker data ' +
            'in your currently logged-in account.\n\n' +
            'Your account credentials and login sessions will remain unchanged.\n\n' +
            'Continue?'
          );

          if (!confirmed) return;

          var restoreResponse = await fetch('/api/backup/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(backup)
          });

          var result = await restoreResponse.json();

          if (!restoreResponse.ok || !result.success) {
            throw new Error(result.error || 'Backup restoration failed.');
          }

          toast('Account backup restored. Reloading...', 'ok');

          setTimeout(function () {
            location.reload();
          }, 1000);

        } catch (error) {
          console.error('Backup import error:', error);
          toast(error.message || 'Could not restore backup.', 'err');

        } finally {
          input.value = '';
        }
      };

      reader.onerror = function () {
        toast('Could not read the selected backup file.', 'err');
        input.value = '';
      };

      reader.readAsText(file);
    };

      $('d-wipe').onclick = async function () {
      if ($('d-confirm').value.trim() !== 'DELETE') {
        return toast('Type DELETE to confirm.', 'err');
      }

      if (!window.confirm(
        'This permanently deletes ALL tracker data from your account, including applications, saved jobs, CV data and preferences. Your account and login will remain active. Continue?'
      )) return;

      try {
        var response = await fetch('/api/account/data', {
          method: 'DELETE'
        });

        var result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || 'Data deletion failed.');
        }

        // Clear any remaining legacy browser-only data.
        dataKeys().forEach(function (key) {
          localStorage.removeItem(key);
        });

        toast('Tracker data deleted. Reloading...', 'ok');

        setTimeout(function () {
          location.reload();
        }, 700);
      } catch (error) {
        console.error('Tracker data deletion error:', error);
        toast(error.message || 'Could not delete tracker data.', 'err');
      }
    };
    dataRefresh();
  }

  /* ================================================================= about */
  function aboutHtml() {
    return block('about version app data sources', '<dl class="kv"><dt>App</dt><dd>IT Ausbildung Application Tracker</dd><dt>Version</dt><dd>' + esc(APP_VERSION) + '</dd><dt>Job sources</dt><dd>Bundesagentur für Arbeit, Ausbildungssuche</dd><dt>Stored in</dt><dd>This browser (some interface settings) and the tracker server (account data, applications, saved jobs, activity history, preferences, readiness checklists and CV data)</dd></dl>') +
      block('tools readiness german assistant cv maker', '<h3>Tools</h3><p class="note"><a href="readiness.html">Application Readiness Center</a> &middot; <a href="german-assistant.html">German Application Assistant</a> &middot; <a href="cv-maker.html">CV Maker</a></p>') +
      block('reset all settings defaults', '<h3>Reset</h3><p class="t">Puts every setting on this page back to its default. Your applications, saved jobs and account are not changed.</p><div class="btns no-top-margin"><button class="btn danger" type="button" id="reset-all">Reset all settings</button></div>');
  }

  /* ================================================================= render */
  var BUILD = {
    account: accountHtml,
    jobs: function () { return ROWS.jobs.map(rowHtml).join(''); },
    notify: function () { return ROWS.notify.map(rowHtml).join('') + notifyHtml(); },
    apps: function () { return ROWS.apps.map(rowHtml).join(''); },
    look: function () { return themeBlock() + ROWS.look.map(rowHtml).join('') + block('preview date format currency', '<div id="preview-box"></div>'); },
    data: dataHtml,
    work: function () { return ROWS.work.map(rowHtml).join(''); },
    about: aboutHtml
  };
  function sectionHtml(s, i) {
    return '<section class="sec" id="' + s.id + '"><div class="sec-head"><span class="no">' + pad(i + 1) + '</span><div class="grow"><h2>' + s.t + '</h2><p>' + s.d + '</p></div>' + (s.reset ? '<button class="linkbtn" type="button" data-reset="' + s.id + '">Reset section</button>' : '') + '</div><div class="body">' + BUILD[s.id]() + '</div></section>';
  }


function renderAll() {
  $('nav').innerHTML = SECTIONS.map(function (s) {
    return '<a href="#' + s.id + '" data-nav="' + s.id + '">' +
      '<span class="nav-icon">' + getSectionIcon(s.icon) + '</span>' +
      '<span class="nav-label">' + s.t + '</span>' +
      '</a>';
  }).join('');

  $('main').innerHTML =
    SECTIONS.map(sectionHtml).join('') +
    '<p class="empty" id="none" hidden>No setting matches your search.</p>';

  // Display only the first section initially
  var sections = $('main').querySelectorAll('section.sec');

  sections.forEach(function (section, index) {
    section.hidden = index !== 0;
  });

  var firstLink = $('nav').querySelector('[data-nav]');
  if (firstLink) firstLink.classList.add('on');

  accountEvents();
  notifyEvents();
  dataEvents();
  refreshPreview();
  aboutEvents();
}

$('nav').addEventListener('click', function (event) {
  var link = event.target.closest('[data-nav]');
  if (!link) return;

  event.preventDefault();

  var id = link.getAttribute('data-nav');

  $('main').querySelectorAll('section.sec').forEach(function (section) {
    section.hidden = section.id !== id;
    section.classList.toggle('is-active', section.id === id);
  });

  $('nav').querySelectorAll('[data-nav]').forEach(function (item) {
    item.classList.toggle('on', item === link);
  });

  history.replaceState(null, '', '#' + id);
  window.scrollTo({ top: 0, behavior: 'smooth' });
});


  function aboutEvents() {
    if (!$('reset-all')) return;
       $('reset-all').onclick = async function () {
      if (!window.confirm('Reset all settings to their defaults?')) return;

      var previousPrefs = JSON.parse(JSON.stringify(PREFS));
      var previousDevice = localStorage.getItem(DEVICE_KEY);

      try {
        // Wait for any previously queued preference save.
        await preferenceSaveQueue;

        // Restore account preference defaults.
        PREFS.base = Object.assign({}, DEF.base);

        PREFS.ext = {
          year: DEF.ext.year,
          autoSearch: DEF.ext.autoSearch,
          appStatus: DEF.ext.appStatus,
          appToday: DEF.ext.appToday,
          appDeadline: DEF.ext.appDeadline
        };

        PREFS.v2 = {
          language: DEF.v2.language,
          dateFormat: DEF.v2.dateFormat,
          currency: DEF.v2.currency,
          deadlineReminders: DEF.v2.deadlineReminders,
          reminderDays: DEF.v2.reminderDays,
          followUpDays: DEF.v2.followUpDays,
          startPage: DEF.v2.startPage,
          weeklyGoal: DEF.v2.weeklyGoal,
          density: DEF.v2.density,
          confirmDelete: DEF.v2.confirmDelete
        };

        var response = await fetch('/api/preferences', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(PREFS)
        });

        var result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || 'Preference reset failed.');
        }

        // Reset device-only settings after server confirmation.
        localStorage.removeItem(DEVICE_KEY);



        renderAll();
        applyTheme();
        applyA11y();

        flag('Settings reset', 'ok');
        toast('All settings are back to their defaults.', 'ok');

      } catch (error) {
        // Restore the previous in-memory and device settings.
        PREFS = previousPrefs;

        if (previousDevice === null) {
          localStorage.removeItem(DEVICE_KEY);
        } else {
          localStorage.setItem(DEVICE_KEY, previousDevice);
        }

        console.error('Settings reset failed:', error);
        toast('Settings could not be reset. Your previous settings were restored.', 'err');
      }
    };
  }

  /* ================================================================= events */
  var typeTimer;
  function saveField(el) {
    var s = el.getAttribute('data-s'); if (!s) return;
    var k = el.getAttribute('data-k'), v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number') { var n = Math.max(+el.min, Math.min(+el.max, parseInt(v, 10) || 0)); v = String(n); }
    if (!write(s, k, v)) return;
    if (k === 'largeText' || k === 'reduceMotion') applyA11y();
    if (k === 'language' || k === 'dateFormat' || k === 'currency') refreshPreview();
    if (k === 'notifications' && v && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission().then(notifyState); } catch (e) {} }
  }
  document.addEventListener('change', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-s')) saveField(e.target); });
  document.addEventListener('input', function (e) {
    var el = e.target; if (!(el.getAttribute && el.getAttribute('data-s')) || el.type === 'checkbox' || el.tagName === 'SELECT') return;
    flag('Saving...', ''); clearTimeout(typeTimer); typeTimer = setTimeout(function () { saveField(el); }, 350);
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    var chip = t.closest('[data-chip]'), pick = t.closest('[data-theme-pick]'), rst = t.closest('[data-reset]'), clr = t.closest('[data-clear]');
    if (chip) { var inp = $(chip.getAttribute('data-target')); inp.value = chip.getAttribute('data-chip'); saveField(inp); inp.focus(); }
    if (pick) { if (write('v2', 'themeMode', pick.getAttribute('data-theme-pick'))) applyTheme(); }
    if (rst) {
      var id = rst.getAttribute('data-reset'); if (!window.confirm('Reset this section to its defaults?')) return;
      ROWS[id] && ROWS[id].forEach(function (r) { write(r.s, r.k, DEF[r.s][r.k]); });
      if (id === 'look') write('v2', 'themeMode', DEF.v2.themeMode);
      var sec = $(id); sec.querySelector('.body').innerHTML = BUILD[id](); notifyEvents(); refreshPreview(); applyTheme(); applyA11y(); toast('Section reset.', 'ok');
    }


if (clr) {
  var key = clr.getAttribute('data-clear');
  var label = clr.getAttribute('data-label');

  if (!confirmAsk('Clear ' + label.toLowerCase() + '?')) return;



      var serverEndpoints = {
  recentSearches: '/api/recent-searches',
  recentlyViewedJobs: '/api/recently-viewed',
  seenJobIds: '/api/seen-jobs',
  savedJobs: '/api/saved-jobs',
  jobAlerts: '/api/job-alerts',
  trackerNotifications: '/api/notifications'
};

  if (serverEndpoints[key]) {
    fetch(serverEndpoints[key], {
      method: 'DELETE',
      credentials: 'same-origin'
    })
      .then(async function (response) {
        var result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Could not clear ' + label + '.');
        }

        toast(
          (result.deleted || 0) + ' ' + label.toLowerCase() + ' cleared.',
          'ok'
        );

        await dataRefresh();
      })
      .catch(function (error) {
        console.error('Clear ' + key + ' error:', error);
        toast('Could not clear ' + label.toLowerCase() + '.', 'err');
      });
  } else {
    try {
      localStorage.removeItem(key);
      dataRefresh();
      toast(label + ' cleared.', 'ok');
    } catch (error) {
      toast('Could not clear ' + label.toLowerCase() + '.', 'err');
    }
  }
}


  });

  /* search */
  $('find').addEventListener('input', function () {
    var q = this.value.trim().toLowerCase(), any = false;
    SECTIONS.forEach(function (s) {
      var sec = $(s.id), items = sec.querySelectorAll('.srow, .sblock'), shown = 0;
      items.forEach(function (it) { var hit = !q || it.getAttribute('data-find').indexOf(q) > -1 || s.t.toLowerCase().indexOf(q) > -1; it.hidden = !hit; if (hit) shown++; });
      sec.hidden = !shown; var n = document.querySelector('[data-nav="' + s.id + '"]'); if (n) n.hidden = !shown; if (shown) any = true;
    });
    $('none').hidden = any;
  });

  /* highlight the section that is on screen */
  function spy() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === x.target.id); }); });
    }, { rootMargin: '-25% 0px -65% 0px' });
    document.querySelectorAll('section.sec').forEach(function (s) { io.observe(s); });
  }

    async function loadPreferences() {
    try {
      var response = await fetch('/api/preferences', {
        method: 'GET',
        credentials: 'same-origin'
      });

      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }

      var data = await response.json();

      ['base', 'ext', 'v2'].forEach(function (group) {
        if (!data[group] || typeof data[group] !== 'object' || Array.isArray(data[group])) {
          return;
        }

        Object.keys(PREFS[group]).forEach(function (key) {
          if (Object.hasOwn(data[group], key) &&
              typeof data[group][key] === typeof PREFS[group][key]) {
            PREFS[group][key] = data[group][key];
          }
        });
      });
    } catch (error) {
      console.error('Preferences loading failed:', error);
      flag('Could not load settings', 'err');
      toast('Account settings could not be loaded. Please refresh.', 'err');
      return;
    }

    renderAll();
    applyTheme();
    applyA11y();
    spy();

    var first = document.querySelector('[data-nav]');
    if (first) first.classList.add('on');
  }

  loadPreferences();
  var first = document.querySelector('[data-nav]'); if (first) first.classList.add('on');
  // the sign-in script adds the account chip here when it is loaded
 // Refresh account section after server authentication completes
function refreshAccountSection() {
  var account = $('account');
  if (!account || !window.AuthTracker || !AuthTracker.getUser) return;

  var user = AuthTracker.getUser();
  if (!user) return;

  var body = account.querySelector('.body');
  if (!body) return;

  body.innerHTML = accountHtml();
  accountEvents();
}

window.addEventListener('auth:ready', refreshAccountSection);
refreshAccountSection();
})();


// //////////////
