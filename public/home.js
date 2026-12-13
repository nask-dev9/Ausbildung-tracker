/* ==========================================================
   home.js – behaviour for the Home welcome section.
   It only READS/uses existing elements (#job-search, #job-search-btn,
   #field-filter, #company) and never replaces anything in app.js.
   ========================================================== */
(function () {
  'use strict';

  var home = document.getElementById('home');
  if (!home) return;

  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function scrollToEl(el, focus) {
    if (!el) return;
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    if (focus && typeof el.focus === 'function') {
      try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    }
  }

  /* Run a search using the existing job search controls */
  function runSearch(keyword, field) {
    var input = document.getElementById('job-search');
    var select = document.getElementById('field-filter');
    var button = document.getElementById('job-search-btn');

    if (typeof keyword === 'string' && input) input.value = keyword;

    if (typeof field === 'string' && select) {
      select.value = field;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (button) button.click();
    scrollToEl(document.getElementById('job-list') || input, false);
  }

  /* Quick search form */
  var form = document.getElementById('hp-search-form');
  var qInput = document.getElementById('hp-search-input');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      runSearch(qInput ? qInput.value.trim() : '');
    });
  }

  /* IT field chips */
  home.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-hp-field]');
    if (chip) {
      runSearch(undefined, chip.getAttribute('data-hp-field'));
      return;
    }

    var goto = e.target.closest('[data-hp-goto]');
    if (goto) {
      e.preventDefault();
      var target = document.getElementById(goto.getAttribute('data-hp-goto'));
      scrollToEl(target, true);
    }
  });

  /* Show the welcome section only on the Home view.
     Listens in the capture phase so it works even if app.js
     stops the click or prevents the default navigation. */
  function setVisible(visible) {
    home.classList.toggle('hp-hidden', !visible);
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest('.main-nav a, .nav-dropdown-menu a');
    if (link) {
      setVisible(link.getAttribute('href') === '#home');
      return;
    }
    if (e.target.closest('#settings-btn')) setVisible(false);
  }, true);
})();
