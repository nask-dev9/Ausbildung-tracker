
// (function () {
//   'use strict';

//   const STORAGE_PREFIX = 'appCandidateProfile.v1.';

//   function getCurrentUser() {
//     if (!window.AuthTracker) return null;

//     const user = window.AuthTracker.getUser();

//     if (!user || !user.email) return null;

//     return {
//       email: user.email.trim().toLowerCase()
//     };
//   }

//   function getStorageKey(email) {
//     return STORAGE_PREFIX + encodeURIComponent(email);
//   }

//   function getProfile() {
//     const user = getCurrentUser();

//     if (!user) return null;

//     try {
//       const saved = localStorage.getItem(
//         getStorageKey(user.email)
//       );

//       return saved ? JSON.parse(saved) : null;
//     } catch (error) {
//       console.error('Could not load candidate profile:', error);
//       return null;
//     }
//   }

//   function saveProfile(profile) {
//     const user = getCurrentUser();

//     if (!user) {
//       return {
//         ok: false,
//         error: 'You must be logged in.'
//       };
//     }

//     if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
//       return {
//         ok: false,
//         error: 'Invalid profile data.'
//       };
//     }

//     const cleanArray = (value) => {
//       if (!Array.isArray(value)) return [];

//       return [...new Set(
//         value
//           .filter(item => typeof item === 'string')
//           .map(item => item.trim())
//           .filter(Boolean)
//       )].slice(0, 50);
//     };

//     const cleanString = (value, maxLength = 100) => {
//       return typeof value === 'string'
//         ? value.trim().slice(0, maxLength)
//         : '';
//     };

//     const cleanProfile = {
//       version: 1,
//       skills: cleanArray(profile.skills),
//       preferredFields: cleanArray(profile.preferredFields),
//       germanLevel: cleanString(profile.germanLevel, 2),
//       preferredLocations: cleanArray(profile.preferredLocations),
//       educationLevel: cleanString(profile.educationLevel, 100),
//       updatedAt: new Date().toISOString()
//     };

//     try {
//       localStorage.setItem(
//         getStorageKey(user.email),
//         JSON.stringify(cleanProfile)
//       );

//       return {
//         ok: true,
//         profile: cleanProfile
//       };
//     } catch (error) {
//       console.error('Could not save candidate profile:', error);

//       return {
//         ok: false,
//         error: 'Could not save profile. Check your browser storage.'
//       };
//     }
//   }

//   function deleteProfile() {
//     const user = getCurrentUser();

//     if (!user) return false;

//     try {
//       localStorage.removeItem(getStorageKey(user.email));
//       return true;
//     } catch (error) {
//       console.error('Could not delete candidate profile:', error);
//       return false;
//     }
//   }

//   window.CandidateProfileStore = {
//     get: getProfile,
//     save: saveProfile,
//     delete: deleteProfile
//   };

// })();

/* ==========================================================
   candidate-profile.js – "My Match Profile"

   - Loads, saves and clears the profile (per logged-in user, in this browser).
   - Turns the comma-separated text into clean lists for your matching code.
   - Optional: set API_URL to send / load the profile from your C++ backend.

   For your matching code:
     CandidateProfile.get()   -> { skills:[], preferredFields:[], germanLevel,
                                   educationLevel, preferredLocations:[], updatedAt }
     window event "candidateProfileSaved"  (detail = the same object)
   ========================================================== */
(function () {
  'use strict';

  /* ===== SETTINGS ===== */
  var API_URL = '/api/profile';           /* e.g. '/api/profile'  – leave '' to use this browser only */
  var MAX_ITEMS = 30;          /* max skills / fields / cities */
  var MAX_LENGTH = 50;         /* max characters per item */
  /* ==================== */

  var form = document.getElementById('candidate-profile-form');
  if (!form) return;

  function $(id) { return document.getElementById(id); }
  var fieldset = $('candidate-profile-fields');
  var statusEl = $('candidate-profile-status');
  var el = {
    skills: $('candidate-skills'),
    fields: $('candidate-fields'),
    german: $('candidate-german'),
    education: $('candidate-education'),
    locations: $('candidate-locations')
  };

    var locationSearch = $('candidate-location-search');
  var locationSuggestions = $('candidate-location-suggestions');

  var GERMAN = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

  var EDUCATION = [
  '',
  'Hauptschulabschluss',
  'Mittlere Reife',
  'Fachhochschulreife',
  'Abitur',
  'Other'
];
    /* German city suggestions */
  var GERMAN_CITIES = [
    'Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt am Main',
    'Stuttgart', 'Düsseldorf', 'Leipzig', 'Dortmund', 'Essen',
    'Bremen', 'Dresden', 'Hannover', 'Nürnberg', 'Duisburg',
    'Bochum', 'Wuppertal', 'Bielefeld', 'Bonn', 'Münster',
    'Karlsruhe', 'Mannheim', 'Augsburg', 'Wiesbaden', 'Aachen',
    'Freiburg im Breisgau', 'Kiel', 'Lübeck', 'Mainz', 'Rostock',
    'Potsdam', 'Saarbrücken', 'Regensburg', 'Ulm', 'Heidelberg',
    'Ingolstadt', 'Würzburg', 'Darmstadt', 'Oldenburg', 'Osnabrück'
  ];



  /* ---------- helpers ---------- */
  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = kind ? 'is-' + kind : '';
  }

  /* "C++, HTML,  css" -> ["C++","HTML","css"] (trimmed, no duplicates, limited) */
  function toList(text) {
    var seen = {}, out = [];
    String(text || '').split(/[,;\n]+/).forEach(function (raw) {
      var item = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
      var key = item.toLowerCase();
      if (item && !seen[key] && out.length < MAX_ITEMS) { seen[key] = true; out.push(item); }
    });
    return out;
  }
  function pick(value, allowed) { return allowed.indexOf(value) > -1 ? value : ''; }

    function renderLocationSuggestions() {
    var query = locationSearch.value.trim().toLowerCase();
    locationSuggestions.innerHTML = '';

    if (!query) return;

    var existing = toList(el.locations.value).map(function (city) {
      return city.toLowerCase();
    });

    var matches = GERMAN_CITIES.filter(function (city) {
      return city.toLowerCase().includes(query) &&
        existing.indexOf(city.toLowerCase()) === -1;
    }).slice(0, 8);

    matches.forEach(function (city) {
      var option = document.createElement('button');
      option.type = 'button';
      option.textContent = city;
      option.setAttribute('role', 'option');

      option.addEventListener('click', function (event) {
  event.stopPropagation();

  var selected = toList(el.locations.value);
  selected.push(city);

  el.locations.value = selected.join(', ');
  locationSearch.value = '';
  locationSuggestions.innerHTML = '';

  setStatus('Unsaved changes', 'dirty');
});

      locationSuggestions.appendChild(option);
    });

    if (!matches.length) {
      var empty = document.createElement('small');
      empty.textContent = 'No matching cities found. You can enter a city manually.';
      locationSuggestions.appendChild(empty);
    }
  }

  function readForm() {
    return {
      skills: toList(el.skills.value),
      preferredFields: toList(el.fields.value),
      germanLevel: pick(el.german.value, GERMAN),
      educationLevel: pick(el.education.value, EDUCATION),
      preferredLocations: toList(el.locations.value)
    };
  }

  function fillForm(p) {
    p = p || {};
    el.skills.value = (p.skills || []).join(', ');
    el.fields.value = (p.preferredFields || []).join(', ');
    el.german.value = pick(p.germanLevel, GERMAN);
    el.education.value = pick(p.educationLevel, EDUCATION);
    el.locations.value = (p.preferredLocations || []).join(', ');
    renderChips();
  }

  function isEmpty(p) {
    return !p || (!p.skills.length && !p.preferredFields.length && !p.germanLevel &&
      !p.educationLevel && !p.preferredLocations.length);
  }

  /* little skill chips under the skills box */
  var chips = document.createElement('div');
  chips.className = 'candidate-profile-chips';
  chips.setAttribute('aria-hidden', 'true');
  el.skills.parentNode.appendChild(chips);
  function renderChips() {
    chips.innerHTML = '';
    toList(el.skills.value).forEach(function (s) {
      var span = document.createElement('span');
      span.textContent = s;
      chips.appendChild(span);
    });
  }

  /* ---------- optional backend (your C++ server) ---------- */
  function apiLoad() {
    return fetch(API_URL, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) {
        if (r.status === 404 || r.status === 204) return null;
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
  }
  function apiSave(p) {
    return fetch(API_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(p)
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
  }
  function apiDelete() {
    return fetch(API_URL, { method: 'DELETE', credentials: 'same-origin' })
      .then(function (r) { if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status); });
  }

  /* ---------- actions ---------- */
  function announce(profile) {
    window.dispatchEvent(new CustomEvent('candidateProfileSaved', { detail: profile }));
  }

  function load() {
    setStatus('Loading profile...', '');
    fieldset.disabled = true;

    var loading = apiLoad();
    loading.then(function (p) {

      fillForm(p);
      fieldset.disabled = false;
      if (p && !isEmpty(readForm())) {
        var when = p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        setStatus(when ? 'Saved · ' + when : 'Profile saved', 'saved');
      } else {
        setStatus('No profile saved yet', '');
      }
          }).catch(function (error) {
         console.error('Profile loading failed:', error);
         fieldset.disabled = false;
          setStatus('Could not load profile from server. Please try again.', 'error');
       });
  }

  function save(event) {
    event.preventDefault();
    var p = readForm();
    if (isEmpty(p)) { setStatus('Add at least one detail to save.', 'error'); return; }
    p.updatedAt = new Date().toISOString();

    fieldset.disabled = true;
    setStatus('Saving...', '');

    var done = function (note) {
      fieldset.disabled = false;
      fillForm(p);                                   /* show the cleaned-up lists */
      setStatus(note || 'Profile saved', 'saved');
      announce(p);
    };

    apiSave(p)
  .then(function () {
    done();
   })
     .catch(function (error) {
    console.error('Profile save failed:', error);
    fieldset.disabled = false;
    setStatus('Could not save profile to server. Please try again.', 'error');
       });
  }

  function clearProfile() {
  if (!window.confirm('Clear your match profile? This removes your skills and preferences.')) return;

  fieldset.disabled = true;
  setStatus('Clearing profile...', '');

  apiDelete()
    .then(function () {
      fillForm(null);
      fieldset.disabled = false;
      setStatus('Profile cleared', '');
      announce(null);
    })
    .catch(function (error) {
      console.error('Profile deletion failed:', error);
      fieldset.disabled = false;
      setStatus('Could not clear profile from server. Please try again.', 'error');
    });
}
  // /////////
  document.addEventListener('click', function (e) {
  var link = e.target.closest && e.target.closest('a[href="#candidate-profile-section"]');
  if (link) { e.preventDefault(); setTimeout(showCard, 0); }
}, true);
  /* ---------- events ---------- */
  form.addEventListener('submit', save);
  $('candidate-profile-clear').addEventListener('click', clearProfile);


    locationSearch.addEventListener('input', renderLocationSuggestions);

  locationSearch.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      locationSuggestions.innerHTML = '';
      locationSearch.value = '';
    }
  });

  document.addEventListener('click', function (event) {
    if (
      !locationSearch.contains(event.target) &&
      !locationSuggestions.contains(event.target)
    ) {
      locationSuggestions.innerHTML = '';
    }
  });




  form.addEventListener('input', function (e) {
    if (e.target === el.skills) renderChips();
    setStatus('Unsaved changes', 'dirty');
  });
  form.addEventListener('change', function () { setStatus('Unsaved changes', 'dirty'); });

  /* Public API for your matching code */
  window.CandidateProfile = {
    get: function () {
  return apiLoad(); },
    reload: load,
   show: showCard,

  };

  /* ---------- the card is hidden until "Match Profile" is clicked ---------- */
var section = document.getElementById('candidate-profile-section');
function showCard() {
  if (!section) return;
  section.classList.remove('hidden');
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  setTimeout(function () { el.skills.focus({ preventScroll: true }); }, 300);
}

function toggleCard() {
  if (!section) return;
  if (section.classList.contains('hidden')) showCard();
  else section.classList.add('hidden');
}
// /////////

function closeCard() { if (section) section.classList.add('hidden'); }

var cancelBtn = document.getElementById('candidate-profile-close');
if (cancelBtn) cancelBtn.addEventListener('click', closeCard);        // Cancel button

document.addEventListener('keydown', function (e) {                    // Esc key
  if (e.key === 'Escape') closeCard();
});

document.addEventListener('click', function (e) {                      // click outside the card
  if (!section || section.classList.contains('hidden')) return;
  if (section.contains(e.target)) return;
  if (e.target.closest('a[href="#candidate-profile-section"], .au-menu')) return;
  closeCard();
});

// //////////////

document.addEventListener('click', function (e) {
  var link = e.target.closest && e.target.closest('a[href="#candidate-profile-section"]');
  if (link) { e.preventDefault(); showCard(); }
});
if (location.hash === '#candidate-profile-section') showCard();


  load();
})();
