

/* ========================================================
                               ========================================== */
(function () {
  'use strict';
  /* ===== SETTINGS – change these to match your site =====
     PAGE_MODE  true  = buttons open a separate page (login.html / register.html)
                false = buttons open a popup on the same page
     LOGIN_PAGE / REGISTER_PAGE = file names of the two pages
     AFTER_AUTH_PAGE = where the user goes after a successful login/sign-up */
  var PAGE_MODE = false;
  var LOGIN_PAGE = 'login.html';
  var REGISTER_PAGE = 'register.html';
  var HOME_PAGE = 'home.html';        /* public Home page (landing) */
  var AFTER_AUTH_PAGE = 'index.html'; /* the real tracker, shown after login / sign-up */
  /* ===================================================== */

  /* The tracker page is the one that has the app header */
  var IS_APP = !!document.querySelector('.app-header');
  /* The full Settings page (settings.html) is private and has the same profile menu */
  var IS_SETTINGS = !!document.querySelector('[data-au-settings-page]');
  var HAS_MENU = IS_APP || IS_SETTINGS;


  /* ---------- server authentication ---------- */
  var serverUser = null;

  function currentUser() {
    return serverUser;
  }

  /* ---------- validation ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---------- small DOM helper ---------- */
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (html !== undefined) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- modal ---------- */
  var overlay = null, lastFocus = null;

  function field(id, label, type, extra) {
    extra = extra || {};
    var pw = type === 'password';
    return '<div class="au-field">' +
      '<label for="' + id + '">' + label + '</label>' +
      '<div class="au-input-wrap">' +
      '<input id="' + id + '" name="' + id + '" type="' + type + '"' +
      (extra.auto ? ' autocomplete="' + extra.auto + '"' : '') +
      (extra.ph ? ' placeholder="' + extra.ph + '"' : '') + ' required>' +
      (pw ? '<button type="button" class="au-toggle" data-au-toggle="' + id + '" aria-label="Show password">Show</button>' : '') +
      '</div>' +
      (extra.hint ? '<div class="au-hint">' + extra.hint + '</div>' : '') +
      '<span class="au-err" id="' + id + '-err" role="alert"></span></div>';
  }

  function pageFor(mode) { return mode === 'register' ? REGISTER_PAGE : LOGIN_PAGE; }

  function switchLink(mode, text) {
    return PAGE_MODE
      ? '<a class="au-link" href="' + pageFor(mode) + '">' + text + '</a>'
      : '<button type="button" class="au-link" data-au-mode="' + mode + '">' + text + '</button>';
  }

  function viewHTML(mode) {
    if (mode === 'register') {
      return '<h2 id="au-title">Get started free</h2>' +
        '<p class="au-sub">Create your account to track your Ausbildung applications.</p>' +
        '<form id="au-form" novalidate data-mode="register">' +
        '<div class="au-form-msg" id="au-msg" role="status"></div>' +
        field('au-name', 'Full name', 'text', { auto: 'name', ph: 'e.g. Max Mustermann' }) +
        field('au-email', 'Email', 'email', { auto: 'email', ph: 'you@example.com' }) +
        field('au-pass', 'Password', 'password', { auto: 'new-password', hint: 'At least 8 characters, with letters and a number.' }) +
        field('au-pass2', 'Confirm password', 'password', { auto: 'new-password' }) +
        '<label class="au-check"><input type="checkbox" id="au-terms"> <span>I agree to the Terms of Service and Privacy Policy.</span></label>' +
        '<span class="au-err" id="au-terms-err" role="alert"></span>' +
        '<button type="submit" class="au-submit">Create account</button>' +
        '</form>' +
        '<p class="au-switch">Already have an account? ' + switchLink('login', 'Log in') + '</p>';
    }
    return '<h2 id="au-title">Welcome back</h2>' +
      '<p class="au-sub">Log in to continue tracking your applications.</p>' +
      '<form id="au-form" novalidate data-mode="login">' +
      '<div class="au-form-msg" id="au-msg" role="status"></div>' +
      field('au-email', 'Email', 'email', { auto: 'email', ph: 'you@example.com' }) +
      field('au-pass', 'Password', 'password', { auto: 'current-password' }) +
      '<div class="au-row"><label class="au-check"><input type="checkbox" id="au-remember" checked> <span>Keep me logged in</span></label></div>' +
      '<button type="submit" class="au-submit">Log in</button>' +
      '</form>' +
      '<p class="au-switch">New here? ' + switchLink('register', 'Get started free') + '</p>';
  }

  function openModal(mode, message) {
    if (PAGE_MODE) { window.location.href = pageFor(mode); return; }
    closeModal(true);
    lastFocus = document.activeElement;
    overlay = el('div', { 'class': 'au-overlay' });
    var box = el('div', { 'class': 'au-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'au-title' });
    box.innerHTML = '<button type="button" class="au-close" data-au-close aria-label="Close">&times;</button>' + viewHTML(mode);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    if (message) showMsg(message, 'ok');
    var first = box.querySelector('input');
    if (first) first.focus();
  }

  function closeModal(silent) {
    if (!overlay) return;
    overlay.parentNode.removeChild(overlay);
    overlay = null;
    document.body.style.overflow = '';
    if (!silent && lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  function showMsg(text, kind) {
    var m = document.getElementById('au-msg');
    if (!m) return;
    m.textContent = text;
    m.className = 'au-form-msg show ' + (kind || 'error');
  }
  function setErr(id, text) {
    var input = document.getElementById(id);
    var err = document.getElementById(id + '-err');
    if (err) err.textContent = text || '';
    if (input) input.setAttribute('aria-invalid', text ? 'true' : 'false');
  }
  function clearErrors() {
    ['au-name', 'au-email', 'au-pass', 'au-pass2'].forEach(function (id) { setErr(id, ''); });
    var t = document.getElementById('au-terms-err'); if (t) t.textContent = '';
    var m = document.getElementById('au-msg'); if (m) m.className = 'au-form-msg';
  }
  function busy(on) {
    var b = document.querySelector('.au-submit');
    if (b) { b.disabled = on; if (on) b.dataset.t = b.textContent, b.textContent = 'Please wait…'; else if (b.dataset.t) b.textContent = b.dataset.t; }
  }

  /* ---------- actions ---------- */
  function register() {
  clearErrors();

  var name = document.getElementById('au-name').value.trim();
  var email = document.getElementById('au-email').value.trim().toLowerCase();
  var pass = document.getElementById('au-pass').value;
  var pass2 = document.getElementById('au-pass2').value;
  var terms = document.getElementById('au-terms').checked;

  var ok = true;

  if (name.length < 2 || name.length > 80) {
    setErr('au-name', 'Name must be between 2 and 80 characters.');
    ok = false;
  }

  if (!EMAIL_RE.test(email)) {
    setErr('au-email', 'Enter a valid email address.');
    ok = false;
  }

  if (new TextEncoder().encode(pass).length < 12) {
    setErr('au-pass', 'Password must contain at least 12 bytes.');
    ok = false;
  }

  if (new TextEncoder().encode(pass).length > 1024) {
    setErr('au-pass', 'Password is too long.');
    ok = false;
  }

  if (pass !== pass2) {
    setErr('au-pass2', 'Passwords do not match.');
    ok = false;
  }

  if (!terms) {
    document.getElementById('au-terms-err').textContent =
      'Please accept the terms to continue.';
    ok = false;
  }

  if (!ok) return;

  busy(true);

  fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ name: name, email: email, password: pass })
  })
    .then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) {
          throw new Error(data.error || 'Registration failed.');
        }
        return data;
      });
    })
    .then(function () {
      afterAuth('Your account is ready.');
    })
    .catch(function (error) {
      busy(false);
      showMsg(error.message || 'Could not create your account.');
    });
}

  function login() {
  clearErrors();

  var email = document.getElementById('au-email').value.trim().toLowerCase();
  var pass = document.getElementById('au-pass').value;
  var remember = document.getElementById('au-remember').checked;

  var ok = true;

  if (!EMAIL_RE.test(email)) {
    setErr('au-email', 'Enter a valid email address.');
    ok = false;
  }

  if (!pass) {
    setErr('au-pass', 'Enter your password.');
    ok = false;
  }

  if (!ok) return;

  busy(true);

  fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({
      email: email,
      password: pass,
      rememberMe: remember
    })
  })
    .then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) {
          throw new Error(data.error || 'Login failed.');
        }
        return data;
      });
    })
    .then(function (data) {
      afterAuth('Welcome back, ' + data.user.name.split(' ')[0] + '!');
    })
    .catch(function (error) {
      busy(false);
      showMsg(error.message || 'Login failed. Please try again.');
    });
}

  /* After a successful login / sign-up */
    function afterAuth(message) {
    fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'same-origin'
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Could not verify your account session.');
        }
        return response.json();
      })
      .then(function (data) {
        serverUser = data.user;
        toast(message);

        if (pageRoot()) {
          setTimeout(function () {
            window.location.href = AFTER_AUTH_PAGE;
          }, 700);
        } else {
          closeModal(true);
          refreshUI();
        }
      })
      .catch(function (error) {
        busy(false);
        showMsg(error.message || 'Could not verify your login.');
      });
  }

    function logout() {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin'
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Could not log out. Please try again.');
        }

        serverUser = null;

        if (HAS_MENU) {
          window.location.href = HOME_PAGE;
          return;
        }

        refreshUI();
        toast('You have been logged out.');
      })
      .catch(function (error) {
        console.error('Logout failed:', error);
        toast(error.message || 'Logout failed.');
      });
  }

  /* The container on login.html / register.html */
  function pageRoot() { return document.getElementById('au-page'); }

    function renderPage() {
  var root = pageRoot();
  if (!root) return;

  var mode = root.getAttribute('data-mode') === 'register'
    ? 'register'
    : 'login';

  if (currentUser()) {
    if (mode !== 'register') {
      window.location.replace(AFTER_AUTH_PAGE);
      return;
    }

    root.innerHTML =
      '<div class="au-modal au-page-card" role="main">' +
        '<h2>You are already logged in.</h2>' +
        '<p>Please log out before creating another account.</p>' +
        '<button type="button" id="au-logout">Log out</button>' +
      '</div>';

    root.querySelector('#au-logout').addEventListener('click', logout);
    return;
  }

  root.innerHTML =
    '<div class="au-modal au-page-card" role="main" aria-labelledby="au-title">' +
      '<a class="au-back" href="' + HOME_PAGE + '">&larr; Back to home</a>' +
      viewHTML(mode) + '</div>';

  var first = root.querySelector('input');
  if (first) first.focus();
}

  /* ---------- header + hero UI ---------- */
  function toast(text) {
    var t = el('div', { role: 'status' });
    t.textContent = text;
    t.classList.add('au-toast');
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3200);
  }

  function buildSlot() {
    var slot = el('div', { 'class': 'au-slot', id: 'au-slot' });
    var host = document.querySelector('.header-actions');   /* tracker header */
    if (host) host.insertBefore(slot, host.firstChild);
    else if ((host = document.querySelector('.nav .nav-cta') || document.querySelector('.nav'))) {
      host.insertBefore(slot, host.firstChild);               /* Home page header */
    }
    else {
      slot.classList.add('au-slot-fixed');
      document.body.appendChild(slot);
    }
    return slot;
  }

  function refreshUI() {
    var slot = document.getElementById('au-slot') || buildSlot();
    var user = currentUser();
    if (pageRoot()) { slot.classList.add('au-hidden'); return; }   /* no header buttons on the login pages */
    if (user && !HAS_MENU) {          /* Home page, already logged in */
      slot.innerHTML = '<a class="au-btn au-btn-primary" href="' + AFTER_AUTH_PAGE + '">Open tracker</a>' +
        '<button type="button" class="au-btn au-btn-ghost" data-au-logout>Log out</button>';
    } else if (user) {
      var initial = esc(user.name.charAt(0).toUpperCase());
      closeProfileMenu(true);
      slot.innerHTML = '<button type="button" class="au-user" id="au-user-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="au-menu" title="' + esc(user.email) + '">' +
        '<span class="au-avatar" aria-hidden="true">' + initial + '</span>' +
        '<span class="au-name">' + esc(user.name.split(' ')[0]) + '</span>' +
        '<span class="au-caret" aria-hidden="true">&#9662;</span></button>';
    } else {
      slot.innerHTML = PAGE_MODE
        ? '<a class="au-btn au-btn-ghost" href="' + LOGIN_PAGE + '">Log in</a>' +
          '<a class="au-btn au-btn-primary" href="' + REGISTER_PAGE + '">Get started free</a>'
        : '<button type="button" class="au-btn au-btn-ghost" data-au-open="login">Log in</button>' +
          '<button type="button" class="au-btn au-btn-primary" data-au-open="register">Get started free</button>';
    }
    /* Home hero button */
    var actions = document.querySelector('.hp-actions');
    var hero = document.getElementById('au-hero-btn');
    if (actions && !hero) {
      hero = PAGE_MODE
        ? el('a', { id: 'au-hero-btn', 'class': 'au-btn au-btn-primary', href: REGISTER_PAGE }, 'Get started free')
        : el('button', { type: 'button', id: 'au-hero-btn', 'class': 'au-btn au-btn-primary', 'data-au-open': 'register' }, 'Get started free');
      actions.insertBefore(hero, actions.firstChild);
    }
    if (hero) hero.classList.toggle('au-hidden', !!user);
    document.documentElement.classList.toggle('au-logged-in', !!user);
  }

  /* ---------- profile menu (click on the user chip) ---------- */
  
var menuEl = null;

function countOf(id) {
  var n = document.getElementById(id);
  var v = n ? parseInt(n.textContent, 10) : NaN;
  return isNaN(v) ? '' : '<span class="au-menu-count">' + v + '</span>';
}

function menuIcon(name) {
  var icons = {
    applications: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    saved: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    match: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    backup: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 17v4h14v-4"/>',
    logout: '<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
    tracker: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>'
  };

  return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (icons[name] || '') +
    '</svg>';
}

function menuItem(action, icon, label, extra) {
  return '<button type="button" class="au-menu-item" role="menuitem" data-au-menu="' + action + '">' +
    '<span class="au-menu-ico" aria-hidden="true">' + menuIcon(icon) + '</span>' +
    '<span class="au-menu-label">' + label + '</span>' +
    (extra || '') +
    '</button>';
}

function menuHTML(user) {
  var head = '<div class="au-menu-head">' +
    '<span class="au-avatar au-avatar-lg" aria-hidden="true">' +
    esc(user.name.charAt(0).toUpperCase()) +
    '</span>' +
    '<span class="au-menu-who"><strong>' + esc(user.name) +
    '</strong><small>' + esc(user.email) + '</small></span></div>';

  if (!IS_APP && !IS_SETTINGS) {
    return head +
      '<div class="au-menu-group">' +
        menuItem('open-tracker', 'tracker', 'Open tracker') +
      '</div>' +
      '<div class="au-menu-group">' +
        menuItem('logout', 'logout', 'Log out') +
      '</div>';
  }

  return head +
    '<div class="au-menu-group" role="none">' +
      '<div class="au-menu-title">My tracker</div>' +
      menuItem('applications', 'applications', 'My Applications', countOf('applications-count')) +
      menuItem('saved', 'saved', 'Saved Jobs', countOf('saved-jobs-count')) +
      menuItem('match', 'match', 'Match Profile') +
    '</div>' +

    '<div class="au-menu-group" role="none">' +
      '<div class="au-menu-title">Account</div>' +
      menuItem('settings', 'settings', 'Preferences') +
      menuItem('account', 'account', 'Account &amp; password') +
      menuItem('backup', 'backup', 'Backup &amp; restore') +
    '</div>' +

    '<div class="au-menu-group" role="none">' +
      menuItem('logout', 'logout', 'Log out') +
    '</div>';
}

  function placeMenu() {
    var btn = document.getElementById('au-user-btn');
    if (!btn || !menuEl) return;
    var r = btn.getBoundingClientRect();
    var top = Math.round(r.bottom + 8);
    menuEl.style.top = top + 'px';
    menuEl.style.maxHeight = Math.max(160, window.innerHeight - top - 12) + 'px';
    var right = Math.max(12, Math.round(window.innerWidth - r.right));
    var w = menuEl.offsetWidth;
    right = Math.min(right, Math.max(12, window.innerWidth - w - 12));   /* never past the left edge */
    menuEl.style.right = right + 'px';
  }

  /* The menu carries its own styles, so it still looks right if auth.css is old or cached */

  function openProfileMenu() {
    var user = currentUser(), btn = document.getElementById('au-user-btn');
    if (!user || !btn) return;
    closeProfileMenu(true);
    menuEl = el('div', { 'class': 'au-menu', id: 'au-menu', role: 'menu', 'aria-label': 'Account menu' });
    menuEl.innerHTML = menuHTML(user);
    document.body.appendChild(menuEl);
    btn.setAttribute('aria-expanded', 'true');
    placeMenu();
    var first = menuEl.querySelector('.au-menu-item');
    if (first) first.focus({ preventScroll: true });
  }

  function closeProfileMenu(silent) {
    if (!menuEl) return;
    menuEl.parentNode.removeChild(menuEl);
    menuEl = null;
    var btn = document.getElementById('au-user-btn');
    if (btn) { btn.setAttribute('aria-expanded', 'false'); if (!silent) btn.focus(); }
  }

  /* Go to a part of the tracker by using the existing navigation links */
  function goTo(hash) {
    if (!IS_APP) { window.location.href = AFTER_AUTH_PAGE + hash; return; }   /* from the Settings page */
    var link = document.querySelector('.main-nav a[href="' + hash + '"], .nav-links a[href="' + hash + '"]');
    if (link) { link.click(); return; }
    var target = document.querySelector(hash);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // function openSettings(tabId) {
  //   var btn = document.getElementById('settings-btn');
  //   if (!btn) return;
  //   btn.click();
  //   if (tabId) setTimeout(function () { var t = document.getElementById(tabId); if (t) t.click(); }, 60);
  // }

  function runMenuAction(action) {
    closeProfileMenu(true);
    switch (action) {
      case 'applications': goTo('#my-applications'); break;
      case 'readiness': location.href = 'readiness.html'; break;
      case 'saved':        goTo('#saved-jobs'); break;
      case 'alerts':       goTo('#job-alerts'); break;
      case 'match':        if (window.CandidateProfile) CandidateProfile.show(); else goTo('#candidate-profile-section'); break;
      case 'deadlines':    goTo('#deadlines'); break;
      case 'analytics':    goTo('#analytics-section'); break;
      case 'backup':       window.location.href = 'settings.html#data'; break;
      case 'settings':     window.location.href = 'settings.html#discovery'; break;
      case 'account':      window.location.href = 'settings.html#account'; break;
      case 'open-tracker': window.location.href = AFTER_AUTH_PAGE; break;
      case 'logout':       logout(); break;
      default:             if (action.indexOf('sp-') === 0) window.location.hash = action.slice(3);
    }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var userBtn = t.closest && t.closest('#au-user-btn');
    if (userBtn) { menuEl ? closeProfileMenu() : openProfileMenu(); return; }
    var mi = t.closest && t.closest('[data-au-menu]');
    if (mi) { runMenuAction(mi.getAttribute('data-au-menu')); return; }
    if (menuEl && !(t.closest && t.closest('#au-menu'))) closeProfileMenu(true);
    var open = t.closest && t.closest('[data-au-open]');
    if (open) { e.preventDefault(); openModal(open.getAttribute('data-au-open')); return; }
    if (t.closest && t.closest('[data-au-logout]')) { logout(); return; }
    if (!overlay && !pageRoot()) return;
    if (overlay && (t === overlay || (t.closest && t.closest('[data-au-close]')))) { closeModal(); return; }
    var sw = t.closest && t.closest('[data-au-mode]');
    if (sw) { openModal(sw.getAttribute('data-au-mode')); return; }
    var tg = t.closest && t.closest('[data-au-toggle]');
    if (tg) {
      var input = document.getElementById(tg.getAttribute('data-au-toggle'));
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      tg.textContent = show ? 'Hide' : 'Show';
      tg.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    }
  });

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'au-form') {
      e.preventDefault();
      if (e.target.getAttribute('data-mode') === 'register') register(); else login();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (menuEl) {
      var items = Array.prototype.slice.call(menuEl.querySelectorAll('.au-menu-item'));
      var i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); closeProfileMenu(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); return; }
      if (e.key === 'ArrowUp')   { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); return; }
      if (e.key === 'Home')      { e.preventDefault(); items[0].focus(); return; }
      if (e.key === 'End')       { e.preventDefault(); items[items.length - 1].focus(); return; }
      if (e.key === 'Tab')       { closeProfileMenu(true); return; }
    }
    if (!overlay) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Tab') {                      /* keep focus inside the dialog */
      var f = overlay.querySelectorAll('button,input,[href]');
      f = Array.prototype.filter.call(f, function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  window.addEventListener('resize', placeMenu);
  window.addEventListener('scroll', placeMenu, true);



  /* Small public API so the rest of the app can ask who is logged in */
  window.AuthTracker = {
    getUser: currentUser,
    open: openModal,
    logout: logout,

    /* Used by the Settings page */
        updateName: function (name) {
      name = String(name).trim();

      if (!serverUser || name.length < 2 || name.length > 80) {
        return Promise.resolve({ ok: false, error: 'Name must be between 2 and 80 characters.' });
      }

      return fetch('/api/auth/name', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ name: name })
      })
        .then(function (response) {
          return response.json().then(function (data) {
            if (!response.ok) {
              return { ok: false, error: data.error || 'Could not update your name.' };
            }

            serverUser = data.user;
            refreshUI();
            return { ok: true };
          });
        })
        .catch(function () {
          return { ok: false, error: 'Could not connect to the server.' };
        });
    },



changePassword: async function (current, next) {
  if (!serverUser) {
    return {
      ok: false,
      error: 'You are not logged in.'
    };
  }

  if (typeof current !== 'string' || current.length === 0) {
    return {
      ok: false,
      error: 'Current password is required.'
    };
  }

  if (typeof next !== 'string') {
    return {
      ok: false,
      error: 'Invalid new password.'
    };
  }

  const passwordBytes = new TextEncoder().encode(next).length;

  if (passwordBytes < 12 || passwordBytes > 1024) {
    return {
      ok: false,
      error: 'New password must be between 12 and 1024 UTF-8 bytes.'
    };
  }

  if (current === next) {
    return {
      ok: false,
      error: 'New password must be different from your current password.'
    };
  }

  try {
    const response = await fetch('/api/auth/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'same-origin',
      body: JSON.stringify({
        currentPassword: current,
        newPassword: next
      })
    });

    let data = {};

    try {
      data = await response.json();
    } catch {
      // Response was not valid JSON.
    }

    if (!response.ok) {
      return {
        ok: false,
        error: typeof data?.error === 'string'
          ? data.error
          : 'Could not change your password.'
      };
    }

    return { ok: true };

  } catch {
    return {
      ok: false,
      error: 'Could not connect to the server.'
    };
  }
},


        deleteAccount: function (password) {
      if (!serverUser) {
        return Promise.resolve({ ok: false, error: 'You are not logged in.' });
      }

      return fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password: password })
      })
        .then(function (response) {
          return response.json().then(function (data) {
            if (!response.ok) {
              return { ok: false, error: data.error || 'Could not delete your account.' };
            }

            serverUser = null;
            window.location.href = HOME_PAGE;
            return { ok: true };
          });
        })
        .catch(function () {
          return { ok: false, error: 'Could not connect to the server.' };
        });
    }
  };
  function init() {
    fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'same-origin'
    })
      .then(function (response) {
        if (response.status === 401) return null;
        if (!response.ok) {
          throw new Error('Could not verify the account session.');
        }
        return response.json();
      })
      .then(function (data) {
        serverUser = data ? data.user : null;

        if (HAS_MENU && !serverUser) {
          window.location.replace(LOGIN_PAGE);
          return;
        }

        document.documentElement.style.visibility = '';
renderPage();
refreshUI();
window.dispatchEvent(new Event('auth:ready'));

        if (IS_APP && /^#(my-applications|saved-jobs|job-alerts|deadlines|analytics-section)$/.test(location.hash)) {
          setTimeout(function () {
            goTo(location.hash);
          }, 400);
        }
      })
      .catch(function (error) {
        console.error('Authentication check failed:', error);
        document.documentElement.style.visibility = '';

        if (HAS_MENU) {
          window.location.replace(LOGIN_PAGE);
        } else {
          renderPage();
          refreshUI();
        }
      });
  }
  if (HAS_MENU) document.documentElement.style.visibility = 'hidden';   /* no flash before the check */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();




// ///////////////////////////  FOR COUNTING NUMBER /////////////


  document.addEventListener("DOMContentLoaded", () => {
    const counters = document.querySelectorAll(".counter");
    const duration = 1800; // Animation duration in ms

    const animateCounter = (counter) => {
      const target = +counter.getAttribute("data-target");
      const suffix = counter.getAttribute("data-suffix") || "";
      const startTime = performance.now();

      const update = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Ease-out cubic curve for a smooth, natural slowdown at the end
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const currentVal = Math.floor(easeOut * target);

        counter.textContent = currentVal.toLocaleString("en-US") + suffix;

        if (progress < 1) {
          requestAnimationFrame(update);
        } else {
          counter.textContent = target.toLocaleString("en-US") + suffix;
        }
      };

      requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            obs.unobserve(entry.target); // Run only once
          }
        });
      },
      { threshold: 0.3 }
    );

    counters.forEach((counter) => observer.observe(counter));
  });


  // /////// CSP /
  document.addEventListener('DOMContentLoaded', () => {
  const yearElement = document.getElementById('year');

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }
});