const form = document.getElementById('app-form');
const listContainer = document.getElementById('app-list');
const jobListContainer = document.getElementById('job-list');

const jobSearch = document.getElementById('job-search');
const fieldFilter = document.getElementById('field-filter');

const jobModal = document.getElementById('job-modal');
const jobDetailContent = document.getElementById('job-detail-content');
const closeModal = document.getElementById('close-modal');

const locationFilter = document.getElementById('location-filter');
const yearFilter = document.getElementById('year-filter');

let allJobs = [];
let compareJobs = [];
let latestQualityReport = null;

let comparisonJobsLoaded = false;

async function loadComparisonJobs() {
  try {
    const response = await fetch('/api/comparison-jobs', {
      credentials: 'same-origin'
    });

    if (!response.ok) {
      throw new Error('Could not load comparison jobs.');
    }

    const data = await response.json();

    compareJobs = Array.isArray(data.jobs) ? data.jobs : [];
    comparisonJobsLoaded = true;

    renderJobComparison();
    renderJobs(allJobs);

  } catch (error) {
    console.error('Comparison jobs loading error:', error);
    throw error;
  }
}


const totalCount = document.getElementById('total-count');
const appliedCount = document.getElementById('applied-count');
const interviewCount = document.getElementById('interview-count');
const offerCount = document.getElementById('offer-count');
const rejectedCount = document.getElementById('rejected-count');
/**
 * Frontend logic for the Ausbildung Application Tracker.
 * This file talks to our backend API (/api/applications) using fetch(),
 * and renders the results into the page — no frameworks, just plain JS.
 */


// ---------------------------------------------------------------
// Load all applications from the backend and render them
// ---------------------------------------------------------------
async function loadApplications() {
  const res = await fetch('/api/applications');
  const applications = await res.json();
//   const res = await fetch('/api/applications');
// const data = await res.json().catch(() => []);
// const applications = res.ok && Array.isArray(data) ? data : [];

 const applicationCount = applications.length;

  const interviewCount = applications.filter(
  app => app.status === 'interview'
).length;

const offersCount = applications.filter(
  app => app.status === 'offer'
).length;


  const appliedCount = applications.filter(
  app => app.status === 'applied'
).length;

const rejectedCount = applications.filter(
  app => app.status === 'rejected'
).length;


const applicationElement = document.getElementById('stat-application');
const interviewElement = document.getElementById('stat-interview');
const offersElement = document.getElementById('stat-offers');
const appliedElement = document.getElementById('stat-applied');
const rejectedElement = document.getElementById('stat-rejected');

if (applicationElement) {
  applicationElement.textContent = applicationCount;
}


if (interviewElement) {
  interviewElement.textContent = interviewCount;
}


if (offersElement) {
  offersElement.textContent = offersCount;
}


if (appliedElement) {
  appliedElement.textContent = appliedCount;
}

if (rejectedElement) {
  rejectedElement.textContent = rejectedCount;
}


const applicationsCount = document.getElementById('applications-count');


if (applicationsCount) {
  applicationsCount.textContent = applications.length;
}


// Active Jobs Live
const activeCount = document.getElementById('active-count');

if (activeCount) {
  activeCount.textContent = applications.length;
}


  updateDashboard(applications);
  updateApplicationProgress(applications);
  updateUpcomingDeadlines(applications);
  renderCompanyApplicationStats(applications);
  renderApplicationStatusStats(applications);
  renderApplicationAnalytics(applications);
  renderApplications(applications);

}

// /////////////// ANALYTIC CALCULATE ///////


function renderApplicationAnalytics(applications) {
  // const applications = window.applications;

  if (!Array.isArray(applications)) {
    console.warn(
      'Analytics: connect this function to your existing applications array.'
    );
    return;
  }

  const total = applications.length;
  const countStatus = status =>
    applications.filter(app => app.status === status).length;

  const interviews = countStatus('interview');
  const offers = countStatus('offer');
  const rejections = countStatus('rejected');

  const rate = count =>
    total ? `${((count / total) * 100).toFixed(1)}%` : '0%';

  document.getElementById('analytics-total').textContent = total;
  document.getElementById('analytics-interview-rate').textContent =
    rate(interviews);
  document.getElementById('analytics-offer-rate').textContent =
    rate(offers);
  document.getElementById('analytics-rejection-rate').textContent =
    rate(rejections);

  renderMonthlyAnalytics(applications);
  renderCompanyAnalytics(applications);
}

function renderMonthlyAnalytics(applications) {
  const container = document.getElementById(
    'analytics-monthly-chart'
  );

  if (!container) return;

  const counts = {};

  applications.forEach(app => {
    const date = app.dateApplied;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

    const month = date.slice(0, 7);
    counts[month] = (counts[month] || 0) + 1;
  });

  const months = Object.keys(counts).sort().slice(-12);

  if (!months.length) {
    container.textContent = 'No dated applications yet.';
    return;
  }

  const max = Math.max(...months.map(month => counts[month]), 1);

       container.innerHTML = `
    <div class="analytics-bars">
      ${months.map(month => `
        <div class="analytics-bar-item">
          <span>${counts[month]}</span>
          <div class="analytics-bar-track">
            <div class="analytics-bar"></div>
          </div>
          <small>${month}</small>
        </div>
      `).join('')}
    </div>
  `;

  container.querySelectorAll('.analytics-bar').forEach((bar, index) => {
    const month = months[index];
    const height = Math.max(8, counts[month] / max * 100);
    bar.style.height = height + '%';
  });
}

function renderCompanyAnalytics(applications) {
  const container = document.getElementById(
    'analytics-company-table'
  );

  if (!container) return;

  const companies = {};

  applications.forEach(app => {
    const name = app.company || 'Unknown';
    if (!companies[name]) {
      companies[name] = {
        total: 0,
        interviews: 0,
        offers: 0,
        rejections: 0
      };
    }

    const row = companies[name];
    row.total++;

    if (app.status === 'interview') row.interviews++;
    if (app.status === 'offer') row.offers++;
    if (app.status === 'rejected') row.rejections++;
  });

  const rows = Object.entries(companies)
    .sort((a, b) => b[1].total - a[1].total);

  if (!rows.length) {
    container.textContent = 'No application data yet.';
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Company</th>
          <th>Applications</th>
          <th>Interviews</th>
          <th>Offers</th>
          <th>Rejections</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(([name, row]) => `
          <tr>
            <td>${escapeHtml(name)}</td>
            <td>${row.total}</td>
            <td>${row.interviews}</td>
            <td>${row.offers}</td>
            <td>${row.rejections}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}
//  Nav Analytic handler ///////////////////


document.addEventListener('click', function (event) {
  const link = event.target.closest(
    '[data-section="analytics-section"]'
  );

  if (!link) return;

  event.preventDefault();

  const analyticsSection = document.getElementById('analytics-section');
  if (!analyticsSection) return;

  const isHidden = analyticsSection.classList.contains('hidden');

  if (isHidden) {
    document.querySelectorAll('.content-section').forEach(section => {
      section.classList.add('hidden');
    });

    analyticsSection.classList.remove('hidden');
    history.replaceState(null, '', '#analytics-section');

    if (
      typeof applications !== 'undefined' &&
      Array.isArray(applications)
    ) {
      renderApplicationAnalytics(applications);
    }
  } else {
    analyticsSection.classList.add('hidden');
    history.replaceState(
      null,
      '',
      location.pathname + location.search
    );
  }
});


// document.addEventListener('click', function(event) {
//   if (!event.target.closest('#close-analytics')) return;

//   const section = document.getElementById('analytics-section');
//   if (!section) return;

//   section.classList.add('hidden');

//   history.replaceState(
//     null,
//     '',
//     location.pathname + location.search
//   );
// });

document.getElementById('close-analytics')?.addEventListener('click', function () {
  document.getElementById('analytics-section')?.classList.add('hidden');
  history.replaceState(null, '', location.pathname + location.search);
});


// ////////////  CHECK SOURCE HEALTH ////////

async function checkSourceHealth() {
  const container = document.getElementById('source-health-results');
  const button = document.getElementById('check-source-health-btn');

  if (!container) return;

  if (button) {
    button.disabled = true;
    button.textContent = 'Checking...';
  }

  container.textContent = 'Checking Bundesagentur für Arbeit...';

  try {
    const response = await fetch('/api/source-health');
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Health check failed');
    }

    const statusLabels = {
      online: 'Online',
      error: 'Error',
      'no-results': 'No results'
    };

    container.innerHTML = `
      <div class="analytics-panel">
        <h3>${escapeHtml(result.source)}</h3>
        <p>Status: <strong>${escapeHtml(
          statusLabels[result.status] || result.status
        )}</strong></p>
        <p>Jobs retrieved: ${Number(result.jobsRetrieved) || 0}</p>
        <p>Last checked: ${escapeHtml(
          result.checkedAt
            ? new Date(result.checkedAt).toLocaleString()
            : 'Unknown'
        )}</p>
        ${result.error ? `
          <p>Error: ${escapeHtml(result.error)}</p>
        ` : ''}
      </div>
    `;
  } catch (error) {
    container.textContent = `Could not check source: ${error.message}`;
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Check Now';
    }
  }
}

document.getElementById('check-source-health-btn')
  ?.addEventListener('click', checkSourceHealth);


// DASHBOARD UPDATE
function updateDashboard(applications) {
  totalCount.textContent = applications.length;

  appliedCount.textContent =
    applications.filter(app => app.status === 'applied').length;

  interviewCount.textContent =
    applications.filter(app => app.status === 'interview').length;

  offerCount.textContent =
    applications.filter(app => app.status === 'offer').length;

  rejectedCount.textContent =
    applications.filter(app => app.status === 'rejected').length;
}


async function loadJobs() {
    currentJobPage = 1;
    updateJobSearchUrl();
    saveRecentSearch();

  const keywordInput = document.getElementById('job-search');
  const fieldInput = document.getElementById('field-filter');
  const locationInput = document.getElementById('location-filter');
  const sourceInput = document.getElementById('job-source');
  const yearInput = document.getElementById('year-filter');


  const keyword = keywordInput ? keywordInput.value.trim() : '';
  const field = fieldInput ? fieldInput.value.trim() : '';
  const location = locationInput ? locationInput.value.trim() : '';
  const selectedSource = sourceInput ? sourceInput.value : 'all';
  const selectedYear = yearInput ? yearInput.value : '';


  const params = new URLSearchParams();

  if (keyword) params.set('keyword', keyword);

// Do not send the short IT field directly to BA.
// We will filter the returned jobs locally.
   if (location) params.set('location', location);
   if (selectedYear) params.set('year', selectedYear);


  params.set('page', '1');
  params.set('size', '10');

const url = `/api/jobs?${params.toString()}`;


  console.log('JOB SEARCH URL:', url);

  const res = await fetch(url);

  if (!res.ok) throw new Error('Could not load jobs');


 allJobs = await res.json();


let filteredJobs = allJobs;

if (field) {
  const searchField = field.toLowerCase();

  filteredJobs = filteredJobs.filter((job) => {
    const jobField = (job.field || '').toLowerCase();

    return jobField.includes(searchField);
  });
}


if (selectedYear) {
  filteredJobs = allJobs.filter((job) => {
    return job.startDate && job.startDate.startsWith(selectedYear);
  });
}


if (selectedSource !== 'all') {
  filteredJobs = filteredJobs.filter((job) => {
    return job.sourceType === selectedSource;
  });
}


recordDisplayedJobsAsSeen(filteredJobs);
renderJobs(filteredJobs);
}


// HERE IS THE LOADMOREJOBS
async function loadMoreJobs() {
  currentJobPage++;

  const loadMoreButton = document.getElementById('load-more-jobs');

  if (loadMoreButton) {
  loadMoreButton.disabled = true;
  loadMoreButton.textContent = 'Loading...';
}

  const keywordInput = document.getElementById('job-search');
  const fieldInput = document.getElementById('field-filter');
  const locationInput = document.getElementById('location-filter');
  const sourceInput = document.getElementById('job-source');
  const yearInput = document.getElementById('year-filter');

  const keyword = keywordInput ? keywordInput.value.trim() : '';
  const field = fieldInput ? fieldInput.value.trim() : '';
  const location = locationInput ? locationInput.value.trim() : '';
  const source = sourceInput ? sourceInput.value : 'all';
  const year = yearInput ? yearInput.value.trim() : '';


  const params = new URLSearchParams();

  if (keyword) params.set('keyword', keyword);
  if (field) params.set('field', field);
  if (location) params.set('location', location);
  if (source && source !== 'all') {
    params.set('source', source);
  }
  if (year) params.set('year', year);

  params.set('page', currentJobPage);
  params.set('size', '20');

  try {
    const response = await fetch(`/api/jobs?${params.toString()}`);

    if (!response.ok) {
      throw new Error('Could not load more jobs');
    }

    const newJobs = await response.json();

     // Add More One
     if (newJobs.length === 0) {
  currentJobPage--;

  const loadMoreButton = document.getElementById('load-more-jobs');
  const loadMoreStatus = document.getElementById('load-more-status');

  if (loadMoreButton) {
    loadMoreButton.disabled = true;
    loadMoreButton.textContent = 'No More Jobs';
  }

  if (loadMoreStatus) {
    loadMoreStatus.textContent = 'You have reached the end of the available jobs.';
  }

  return;
}

    // Here Additional Filter
    allJobs = [...allJobs, ...newJobs];

    let filteredJobs = allJobs;

    if (year) {
  filteredJobs = filteredJobs.filter((job) => {
    return job.startDate && job.startDate.startsWith(year);
  });
    }

    if (source && source !== 'all') {
  filteredJobs = filteredJobs.filter((job) => {
    return job.sourceType === source;
  });
   }

   recordDisplayedJobsAsSeen(filteredJobs);
  renderJobs(filteredJobs);

   if (loadMoreButton) {
  loadMoreButton.disabled = false;
  loadMoreButton.textContent = 'Load More Jobs';
   }

  } catch (error) {
    currentJobPage--;
    console.error('LOAD MORE ERROR:', error);
    alert('Could not load more jobs.');
  }
}


function filterJobs() {
  const searchTerm = jobSearch.value.toLowerCase().trim();
  const selectedField = fieldFilter.value;

  const filteredJobs = allJobs.filter((job) => {

    const matchesSearch =
      job.title.toLowerCase().includes(searchTerm) ||
      job.company.toLowerCase().includes(searchTerm) ||
      job.location.toLowerCase().includes(searchTerm);

    const matchesField =
      selectedField === '' ||
      job.field.toLowerCase().includes(selectedField.toLowerCase());

    const matchesSource =
     currentJobSource === 'all' ||
    job.sourceType === currentJobSource;

    return matchesSearch && matchesField && matchesSource;
  });

  renderJobs(filteredJobs);
}

jobSearch.addEventListener('input', loadJobs);


// HIER CHANGES IN SEARCH BUTTON
document
  .getElementById('job-search-btn')
  .addEventListener('click', loadJobs);

  document
  .getElementById('job-search')
  .addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    loadJobs();

  }
});



// RECENT SEARCHES — ACCOUNT-SCOPED SERVER STORAGE


// RECENT SEARCHES — ACCOUNT-SCOPED SERVER STORAGE

let recentSearchesCache = [];

async function loadRecentSearches() {
  const wrapper = document.getElementById('recent-searches');

  try {
    const response = await fetch('/api/recent-searches', {
      credentials: 'same-origin'
    });

    if (!response.ok) {
      throw new Error('Could not load recent searches.');
    }

    const data = await response.json();

    recentSearchesCache = Array.isArray(data.searches)
      ? data.searches
      : [];

    renderRecentSearches();
    return recentSearchesCache;
  } catch (error) {
    console.error('Recent searches loading failed:', error);
    recentSearchesCache = [];

    if (wrapper) wrapper.classList.add('hidden');
    return null;
  }
}

async function saveRecentSearch() {
  const search = {
    keyword: document.getElementById('job-search')?.value.trim() || '',
    field: document.getElementById('field-filter')?.value || '',
    location: document.getElementById('location-filter')?.value.trim() || '',
    year: document.getElementById('year-filter')?.value || '',
    source: document.getElementById('job-source')?.value || 'all'
  };

  if (
    !search.keyword &&
    !search.field &&
    !search.location &&
    !search.year &&
    search.source === 'all'
  ) {
    return;
  }

  try {
    const response = await fetch('/api/recent-searches', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ search })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Could not save recent search.');
    }

    await loadRecentSearches();
  } catch (error) {
    console.error('Recent search saving failed:', error);
  }
}

function renderRecentSearches() {
  const wrapper = document.getElementById('recent-searches');
  const list = document.getElementById('recent-searches-list');

  if (!wrapper || !list) return;

  if (!recentSearchesCache.length) {
    wrapper.classList.add('hidden');
    list.innerHTML = '';
    return;
  }

  wrapper.classList.remove('hidden');

  list.innerHTML = recentSearchesCache.map(search => {
    const mainTitle =
      search.keyword || search.field || search.location || 'Ausbildung Jobs';

    const secondaryDetails = [];

    if (search.location && mainTitle !== search.location) {
      secondaryDetails.push(search.location);
    }

    if (search.year) {
      secondaryDetails.push(search.year);
    }

    const fullLabel = secondaryDetails.length > 0
      ? `${mainTitle} • ${secondaryDetails.join(', ')}`
      : mainTitle;

    return `
      <button
        type="button"
        class="recent-tag"
        data-search-id="${escapeHtmlAttr(search.id)}"
      >
        <span>${escapeHtml(fullLabel)}</span>
        <span class="remove-tag" title="Remove">×</span>
      </button>
    `;
  }).join('');
}

// Handle selecting or deleting an individual recent search.
document.addEventListener('click', async (event) => {
  const tag = event.target.closest('.recent-tag');

  if (!tag) return;

  event.preventDefault();

  const searchId = Number(tag.dataset.searchId);

  if (!Number.isSafeInteger(searchId)) return;

  if (event.target.closest('.remove-tag')) {
    try {
      const response = await fetch(
        `/api/recent-searches/${searchId}`,
        {
          method: 'DELETE',
          credentials: 'same-origin'
        }
      );

      if (!response.ok) {
        throw new Error('Could not delete recent search.');
      }

      await loadRecentSearches();
    } catch (error) {
      console.error('Recent search deletion failed:', error);
    }

    return;
  }

  const search = recentSearchesCache.find(item => item.id === searchId);

  if (!search) return;

  const jobSearch = document.getElementById('job-search');
  const fieldFilter = document.getElementById('field-filter');
  const locationFilter = document.getElementById('location-filter');
  const yearFilter = document.getElementById('year-filter');
  const jobSource = document.getElementById('job-source');

  if (jobSearch) jobSearch.value = search.keyword || '';
  if (fieldFilter) fieldFilter.value = search.field || '';
  if (locationFilter) locationFilter.value = search.location || '';
  if (yearFilter) yearFilter.value = search.year || '';
  if (jobSource) jobSource.value = search.source || 'all';

  if (typeof updateJobSearchUrl === 'function') {
    updateJobSearchUrl();
  }

  loadJobs();
});

// Clear all recent searches belonging to the signed-in account.
document.addEventListener('click', async (event) => {
  const clearButton = event.target.closest('#clear-recent-searches');

  if (!clearButton) return;

  event.preventDefault();
  event.stopImmediatePropagation();

  try {
    const response = await fetch('/api/recent-searches', {
      method: 'DELETE',
      credentials: 'same-origin'
    });

    if (!response.ok) {
      throw new Error('Could not clear recent searches.');
    }

    await loadRecentSearches();
  } catch (error) {
    console.error('Clearing recent searches failed:', error);
  }
});



// ////////////// JOB AGE LABEL /////////
// /////////////////////////////////////
function formatJobAge(publishedDate) {
  if (!publishedDate) return '';

  const published = new Date(publishedDate);

  if (Number.isNaN(published.getTime())) return '';

  const now = new Date();
  const diffMs = now - published;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 14) return '1 week ago';

  const weeks = Math.floor(diffDays / 7);

  if (weeks < 5) {
    return `${weeks} weeks ago`;
  }

  const months = Math.floor(diffDays / 30);

  if (months <= 1) return '1 month ago';

  return `${months} months ago`;
}





// //// Clear Filter Listener
////////////////////
const clearJobFiltersBtn = document.getElementById(
  'clear-job-filters'
);

if (clearJobFiltersBtn) {
  clearJobFiltersBtn.addEventListener(
    'click',
    clearJobFilters
  );
}

const clearRecentlyViewedBtn = document.getElementById(
  'clear-recently-viewed-btn'
);

// /////////// CLEAR COMPARISON ////////
// ////////////////////////////////////////////
const clearJobComparison =
  document.getElementById('clear-job-comparison');

if (clearJobComparison) {
  clearJobComparison.addEventListener('click', async () => {
    try {
      const response = await fetch('/api/comparison-jobs', {
        method: 'DELETE',
        credentials: 'same-origin'
      });

      if (!response.ok) {
        throw new Error('Could not clear comparison jobs.');
      }

      compareJobs = [];
      renderJobComparison();
      renderJobs(allJobs);

    } catch (error) {
      console.error('Clear comparison error:', error);
      alert('Could not clear comparison jobs. Please try again.');
    }
  });
}


fieldFilter.addEventListener('change', loadJobs);
document
  .getElementById('load-more-jobs')
  .addEventListener('click', loadMoreJobs);

locationFilter.addEventListener('input', loadJobs);
yearFilter.addEventListener('change', loadJobs);
document.getElementById('job-source').addEventListener('change', loadJobs);


// document

const jobSort = document.getElementById('job-sort');

if (jobSort) {
  const savedSort = localStorage.getItem('jobSort');

  if (savedSort) {
    jobSort.value = savedSort;
  }

  jobSort.addEventListener('change', () => {
    localStorage.setItem('jobSort', jobSort.value);
    renderJobs(allJobs);
  });
}


const jobSource = document.getElementById('job-source');

jobSource.addEventListener('change', (event) => {
  currentJobSource = event.target.value;
  filterJobs();
});


////////////////  COMPARE JOBS //////////////////
// /////////////////////////////////////////////
document.addEventListener('click', async event => {
  const button = event.target.closest('.compare-job-btn');

  if (!button) return;

  try {
    if (!comparisonJobsLoaded) {
      await loadComparisonJobs();
    }

    const job = allJobs.find(
      item => String(item.id) === String(button.dataset.jobId)
    );

    if (!job) return;

    const alreadySelected = compareJobs.some(
      item => String(item.id) === String(job.id)
    );

    let response;

    if (alreadySelected) {
      response = await fetch(
        `/api/comparison-jobs/${encodeURIComponent(job.id)}`,
        {
          method: 'DELETE',
          credentials: 'same-origin'
        }
      );
    } else {
      if (compareJobs.length >= 3) {
        alert('You can compare up to 3 jobs.');
        return;
      }

      response = await fetch('/api/comparison-jobs', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ job })
      });
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Could not update comparison.');
    }

    if (alreadySelected) {
      compareJobs = compareJobs.filter(
        item => String(item.id) !== String(job.id)
      );
    } else {
      compareJobs.push(job);
    }

    renderJobs(allJobs);
    renderJobComparison();

  } catch (error) {
    console.error('Comparison update error:', error);
    alert(error.message || 'Could not update comparison.');
  }
});

// //////// RENDER COMPARISON //////////
// ////////////////////////////////////
function renderJobComparison() {
  const section = document.getElementById('job-comparison-section');
  const container = document.getElementById('job-comparison-container');

  if (!section || !container) return;

  if (!compareJobs.length) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');

  container.innerHTML = `
    <div class="job-comparison-grid">
      ${compareJobs.map(job => `
        <div class="comparison-card">
          <h3>${escapeHtml(job.title || 'Ausbildung')}</h3>

          <p><strong>Company:</strong><br>
            ${escapeHtml(job.company || 'Unknown')}
          </p>

          <p><strong>Location:</strong><br>
            ${escapeHtml(job.location || 'Unknown')}
          </p>

          <p><strong>IT Field:</strong><br>
            ${escapeHtml(job.field || 'Not specified')}
          </p>

          <p><strong>Start Date:</strong><br>
            ${escapeHtml(job.startDate || 'Not specified')}
          </p>

          <p><strong>Published:</strong><br>
            ${escapeHtml(job.publishedDate || 'Not specified')}
          </p>

          <p><strong>Source:</strong><br>
            ${escapeHtml(job.source || 'Unknown')}
          </p>

          <div class="job-actions">
            <button
  type="button"
  class="primary-btn details-btn"
  data-reference="${escapeHtmlAttr(
    job.sourceType === 'AUSBILDUNG'
      ? job.id
      : (job.referenceNumber || job.id)
  )}"
>
  View Details
</button>

            <a
              class="secondary-btn"
              href="${safeUrlForAttribute(job.url)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              Apply
            </a>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}


// /// SHARE JOBS ///////////
// ////////////////////////////
async function shareJob(jobId) {
  const job = allJobs.find(job => job.id === jobId);

  if (!job) {
    console.error('SHARE ERROR: Job not found:', jobId);
    return;
  }

  const shareData = {
    title: job.title,
    text: `${job.title} at ${job.company}\n${job.location}`,
    url: job.url || window.location.href
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }

    const fallbackText =
      `${shareData.title}\n` +
      `${shareData.text}\n` +
      `${shareData.url}`;

    await navigator.clipboard.writeText(fallbackText);

    alert('Job details copied to clipboard.');
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error('SHARE ERROR:', error);
      alert('Could not share this job.');
    }
  }
}


// ////// COPY JOBS DETAIL
// ////////////////////

async function copyJobDetails(jobId) {
  const job = allJobs.find(item => item.id === jobId);

  if (!job) {
    alert('Job not found.');
    return;
  }

  const text = [
    `Ausbildung: ${job.title}`,
    `Company: ${job.company}`,
    `Location: ${job.location}`,
    `Start: ${job.startDate || 'Not specified'}`,
    `Field: ${job.field || 'Not specified'}`,
    `Published: ${job.publishedDate || 'Not specified'}`,
    `Source: ${job.source || 'Unknown'}`,
    `Apply: ${job.url || 'Not available'}`
  ].join('\n');

  try {
    await navigator.clipboard.writeText(text);

    alert('Job details copied to clipboard.');
  } catch (error) {
    console.error('COPY JOB ERROR:', error);
    alert('Could not copy job details.');
  }
}


// ///////////////// JOB RENDER DETAIL /////////
// ////////////////////////////////////////////
let recentlyViewedCache = [];
let seenJobIds = new Set();
let newJobIdsForSession = new Set();
let seenJobsLoaded = false;
let seenJobsLoadPromise = null;
let pendingSeenJobIds = new Set();


function renderJobs(jobs) {

  const sortInput = document.getElementById('job-sort');
const sortType = sortInput ? sortInput.value : 'default';

if (sortType === 'newest') {
  jobs = [...jobs].sort((a, b) =>
    String(b.publishedDate || '').localeCompare(
      String(a.publishedDate || '')
    )
  );
}

if (sortType === 'oldest') {
  jobs = [...jobs].sort((a, b) =>
    String(a.publishedDate || '').localeCompare(
      String(b.publishedDate || '')
    )
  );
}


if (sortType === 'start-date') {
  jobs = [...jobs].sort((a, b) =>
    String(a.startDate || '').localeCompare(
      String(b.startDate || '')
    )
  );
}


// here add something Additional
  const resultCount = document.getElementById('jobs-result-count');

if (resultCount) {
  resultCount.textContent =
    `${jobs.length} ${jobs.length === 1 ? 'position' : 'positions'} found`;
}


  // Ausbildung SEARCH ////////////////////////////////
  if (!jobs.length) {
  // jobsList.innerHTML = `
  jobListContainer.innerHTML = `
    <div class="empty-state job-empty-state">
      <h3>No Ausbildung jobs found</h3>

      <p>
        Try changing your search, location, field, or start year.
      </p>

      <button
        id="empty-clear-filters"
        class="secondary-btn"
      >
        Clear Filters
      </button>

      <button
        id="empty-broad-search"
        class="secondary-btn"
      >
        Search All Ausbildung Jobs
      </button>
    </div>
  `;

  const emptyClearButton =
    document.getElementById('empty-clear-filters');

  if (emptyClearButton) {
    emptyClearButton.addEventListener('click', () => {
      clearJobFilters();
    });
  }

  const broadSearchButton =
    document.getElementById('empty-broad-search');

  if (broadSearchButton) {
    broadSearchButton.addEventListener('click', () => {
      document.getElementById('job-search').value = '';
      document.getElementById('field-filter').value = '';
      document.getElementById('location-filter').value = '';
      document.getElementById('year-filter').value = '';
      document.getElementById('job-source').value = 'all';

      loadJobs();


    });
  }

  return;
}


  //  VIEWED CHECKED BY USER ////////////


const viewedJobIds = new Set(
  recentlyViewedCache.map(job => String(job.id))
);;


  jobListContainer.innerHTML = jobs.map((job) => `
    <div class="job-item">


      <div class="job-info">
        <h3>${escapeHtml(job.title)}</h3>



            ${isJobNew(job) ? `
      <span class="job-new-badge">🆕 New</span>
       ` : ''}

           ${viewedJobIds.has(job.id)
  ? `<span class="viewed-badge">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      Viewed
    </span>`
  : ''}



        <p class="job-company">
          🏢 ${escapeHtml(job.company)}
        </p>

       <button
  type="button"
  class="company-link"
  data-company="${escapeHtmlAttr(job.company || '')}"
>
  <svg class="company-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"></path>
    <path d="M6 12H4a2 2 0 0 0-2 2v8"></path>
    <path d="M18 9h2a2 2 0 0 1 2 2v11"></path>
    <path d="M10 6h4"></path>
    <path d="M10 10h4"></path>
    <path d="M10 14h4"></path>
    <path d="M10 18h4"></path>
  </svg>
  <span class="company-name">${escapeHtml(job.company || 'Unknown')}</span>
</button>


        <p class="job-details">
          📍 ${escapeHtml(job.location || 'Germany')}
           &nbsp;•&nbsp;
          📅 Start: ${escapeHtml(job.startDate || 'Not specified')}
        </p>

         ${job.startDate ? `
         <p class="job-start-countdown">
        ${getStartDateStatus(job.startDate)}
       </p>
      ` : ''}

      ${
        job.publishedDate
          ? `<p class="job-published">
          🕒 Published: ${escapeHtml(job.publishedDate)}
           </p>`
         : ''
       }
        ${job.publishedDate ? `
  <span class="job-age">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
      <line x1="16" y1="2" x2="16" y2="6"></line>
      <line x1="8" y1="2" x2="8" y2="6"></line>
      <line x1="3" y1="10" x2="21" y2="10"></line>
    </svg>
    ${formatJobAge(job.publishedDate)}
  </span>
` : ''}



        <p class="job-field">
          ${escapeHtml(job.field)}
        </p>


       <span class="job-source-badge">
      ${escapeHtml(getSourceLabel(job))}
     </span>
      </div>




      <div class="job-actions">
  <button
    class="details-btn"
    data-reference="${escapeHtmlAttr(
  job.sourceType === 'AUSBILDUNG'
    ? job.id
    : job.referenceNumber
)}"
  >
    View Details
  </button>






  <a
  class="apply-btn"
  href="${safeUrlForAttribute(job.url, 'https://www.arbeitsagentur.de/jobsuche')}"
  target="_blank"
  rel="noopener noreferrer"
>
  <span>Apply</span>
  <svg class="apply-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <line x1="7" y1="17" x2="17" y2="7"></line>
    <polyline points="7 7 17 7 17 17"></polyline>
  </svg>
</a>


<button
  type="button"
  class="match-profile-btn"
  data-job-id="${escapeHtmlAttr(job.id)}"
  title="Check how well your profile matches this Ausbildung"
  aria-label="Check my Ausbildung match"
>
  <span class="match-btn-icon">✦</span>
  <span class="match-btn-text">Match with my profile</span>
</button>



 <button class="track-btn" data-job-id="${escapeHtmlAttr(job.id)}">
  <svg class="track-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
  <span>Track Ausbildung</span>
</button>


  <button class="save-job-btn" data-job-id="${escapeHtmlAttr(job.id)}" aria-label="Save Job">
  <svg class="bookmark-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
  </svg>
</button>

 <button class="secondary-btn compare-job-btn" data-job-id="${escapeHtmlAttr(job.id)}">
  <svg class="compare-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M18 20V10"></path>
    <path d="M12 20V4"></path>
    <path d="M6 20v-6"></path>
  </svg>
  <span>Compare</span>
</button>


 <button class="share-job-btn" data-job-id="${escapeHtmlAttr(job.id)}">
  <svg class="share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="18" cy="5" r="3"></circle>
    <circle cx="6" cy="12" r="3"></circle>
    <circle cx="18" cy="19" r="3"></circle>
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
  </svg>
  <span>Share</span>
</button>

<button class="copy-job-btn" data-job-id="${escapeHtmlAttr(job.id)}">
  <!-- Modern Dual-Document Clipboard SVG -->
  <svg class="copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
  </svg>
  <span>Copy</span>
</button>


</div>


</div>



  `).join('');

  // Track buttons   Here is the Just listener
  // //////////////////////////////////////////////////
  document.querySelectorAll('.track-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const jobId = button.dataset.jobId;
      trackJob(jobs, jobId);
    });
  });


  // ////////////// match profile

jobListContainer.querySelectorAll('.match-profile-btn').forEach(button => {
  button.addEventListener('click', async () => {
    const jobId = button.dataset.jobId;
    const job = jobs.find(item => String(item.id) === String(jobId));

    if (!job) {
      alert('Could not find this Ausbildung job.');
      return;
    }

    const profile = window.CandidateProfile
      ? window.CandidateProfile.get()
      : null;

    if (!profile) {
      if (window.CandidateProfile) {
        window.CandidateProfile.show();
      } else {
        alert('Candidate profile is not available.');
      }
      return;
    }

    button.disabled = true;
    // button.textContent = 'Calculating match...';
    button.querySelector('.match-btn-text').textContent = 'Analyzing profile...';

    try {
      const response = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Matching failed.');
      }

      const result = data.results && data.results[0];

      if (!result) {
        throw new Error('No matching result returned.');
      }

      showMatchModal(result, job);

    } catch (error) {
      console.error('Profile matching error:', error);
      alert('Could not calculate match: ' + error.message);
    } finally {
      button.disabled = false;
      // button.textContent = 'Match with my profile';
      button.querySelector('.match-btn-text').textContent = 'Check My Match';
    }
  });
});


// ////////// new constant handler

function showMatchModal(result, job) {
  // Remove an existing modal if present
  document.getElementById('match-result-modal')?.remove();

  const score = Math.max(
    0,
    Math.min(100, Number(result.matchPercentage) || 0)
  );

  const matchedSkills = result.matchedSkills || [];

  const missingSkills = result.missingSkills || [];
const potentialGaps = result.potentialSkillGaps || [];
const hasEmployerRequirements =
  result.skillMatchMethod === 'employer_requirements';


  const unknownFactors = result.unknownFactors || [];
  const inferredFactors = result.inferredFactors || [];

  const breakdown = result.breakdown || {};

  const escapeHTML = value =>
    String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);

  const factorNames = {
    skills: 'Occupational skill relevance',
    field: 'Ausbildung field',
    location: 'Preferred location',
    german: 'German language profile',
    education: 'Education profile'
  };

  const factorsHTML = Object.entries(breakdown).map(([key, factor]) => {
    const name = factorNames[key] || key;
    const value = Number(factor.score);
    const weight = Number(factor.weight);

    return `
      <div class="match-factor">
        <div class="match-factor-heading">
          <span>${escapeHTML(name)}</span>
          <strong>${Number.isFinite(value) ? value.toFixed(0) + '%' : 'N/A'}</strong>
        </div>
        <div class="match-factor-track">
          <div class="match-factor-fill"></div>
        </div>
        <small>
          Weight: ${Number.isFinite(weight) ? weight + '%' : 'Unknown'}
          · ${escapeHTML(factor.method || 'Profile comparison')}
        </small>
      </div>
    `;
  }).join('');
    const factorValues = Object.values(breakdown);

  // Widths are applied after the factor HTML is inserted.

  const skillsHTML = (items, emptyText) => {
    if (!items.length) {
      return `<p class="match-empty">${escapeHTML(emptyText)}</p>`;
    }

    return `
      <div class="match-tags">
        ${items.map(item =>
          `<span class="match-tag">${escapeHTML(item)}</span>`
        ).join('')}
      </div>
    `;
  };

  const unknownHTML = unknownFactors.length
    ? unknownFactors.map(factor => `
        <li>
          <strong>${escapeHTML(factorNames[factor] || factor)}</strong>
          <span>Insufficient job information to assess this factor.</span>
        </li>
      `).join('')
    : '<li>No unknown factors were reported.</li>';

  const modal = document.createElement('div');
  modal.id = 'match-result-modal';
  modal.className = 'match-modal-overlay';

  modal.innerHTML = `
    <div class="match-modal" role="dialog"
         aria-modal="true" aria-labelledby="match-modal-title">

      <div class="match-modal-header">
        <div>
          <span class="match-eyebrow">PROFILE ANALYSIS</span>
          <h2 id="match-modal-title">Ausbildung match results</h2>
          <p>${escapeHTML(job.title || 'Ausbildung')} ·
             ${escapeHTML(job.company || '')}</p>
        </div>
        <button class="match-close" aria-label="Close">&times;</button>
      </div>

      <div class="match-score-section">
        <div class="match-score-circle match-score-dynamic">
          <div>
            <strong>${score.toFixed(1)}%</strong>
            <span>Estimated fit</span>
          </div>
        </div>

        <div class="match-score-description">
          <h3>${score >= 75 ? 'Strong profile alignment' :
                score >= 50 ? 'Moderate profile alignment' :
                'Limited profile alignment'}</h3>
          <p>
            This is an estimated suitability score based on your profile
            and the available job information. It is not an acceptance
            probability.
          </p>
          <span class="match-status-label">
            Estimated potential match
          </span>
        </div>
      </div>

      <div class="match-modal-content">

        <section class="match-section">
          <h3>Match breakdown</h3>
          <div class="match-factors">
            ${factorsHTML || '<p class="match-empty">No factor breakdown available.</p>'}
          </div>
        </section>

        <section class="match-section">
          <h3>Matched skills</h3>
          ${skillsHTML(matchedSkills, 'No skill matches could be established from the available information.')}
        </section>

        <section class="match-section">
          <h3>Potential skills to develop</h3>
          <p class="match-section-description">
            These are inferred areas for development, not confirmed
            employer requirements.
          </p>
          ${skillsHTML(potentialGaps, 'No potential skill gaps were identified.')}
        </section>

        <section class="match-section">
          <h3>Information not available</h3>
          <ul class="match-unknown-list">
            ${unknownHTML}
          </ul>
        </section>

        <section class="match-disclaimer">
          <strong>How to interpret this result</strong>
          <p>
            Some factors are inferred from the Ausbildung occupation,
            while others compare your profile information. The employer's
            actual requirements may differ. Always check the original
            job advertisement.
          </p>
          ${inferredFactors.length ? `
            <p class="match-inferred">
              Inferred factors: ${escapeHTML(inferredFactors.join(', '))}
            </p>
          ` : ''}
        </section>

      </div>

      <div class="match-modal-footer">
        <button class="match-close-btn">Close results</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

       const scoreCircle = modal.querySelector('.match-score-dynamic');
  if (scoreCircle) {
    scoreCircle.style.setProperty('--match-score', score + '%');
  }

    modal.querySelectorAll('.match-factor-fill').forEach((bar, index) => {
    const factor = Object.values(breakdown)[index];
    const value = Number(factor?.score);
    bar.style.width = (Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0) + '%';
  });

  const closeModal = () => modal.remove();

  modal.querySelector('.match-close').addEventListener('click', closeModal);
  modal.querySelector('.match-close-btn').addEventListener('click', closeModal);

  modal.addEventListener('click', event => {
    if (event.target === modal) closeModal();
  });

  const handleEscape = event => {
    if (event.key === 'Escape' && document.body.contains(modal)) {
      closeModal();
      document.removeEventListener('keydown', handleEscape);
    }
  };

  document.addEventListener('keydown', handleEscape);

  modal.querySelector('.match-close').focus();
}


// ACTUAL WORK SAVE BUTTON
  document.querySelectorAll('.save-job-btn').forEach((button) => {
  button.addEventListener('click', () => {
    const jobId = button.dataset.jobId;

    const job = jobs.find(
      (item) => String(item.id) === String(jobId)
    );

    if (job) {
      saveJob(job);
    }
    });
    });

     //  ///// SHARE LISTENER//
  ///////////////////
  document.querySelectorAll('.share-job-btn').forEach(button => {
  button.addEventListener('click', () => {
    shareJob(button.dataset.jobId);

  });
  });

// COPY JOB
  document.querySelectorAll('.copy-job-btn').forEach(button => {
  button.addEventListener('click', () => {
    copyJobDetails(button.dataset.jobId);
  });
});

   }


function getSourceLabel(job) {
  if (job.sourceType === 'BA') {
    return 'BA';
  }

  return job.source || 'Unknown';
}

// /////// SAVE JOBS /////////
// ////////////////////////////

async function saveJob(job) {
  try {
    const response = await fetch('/api/saved-jobs', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ job })
    });

    const result = await response.json();

    if (response.status === 409) {
      alert('This job is already saved.');
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || 'Could not save job.');
    }

    alert(`${job.company} has been saved.`);
    await loadSavedJobs();

  } catch (error) {
    console.error('Save job error:', error);
    alert(error.message || 'Could not save job. Please try again.');
  }
}


function clearJobFilters() {
  document.getElementById('job-search').value = '';
  document.getElementById('field-filter').value = '';
  document.getElementById('location-filter').value = '';
  document.getElementById('year-filter').value = '';
  document.getElementById('job-source').value = 'all';

  loadJobs();
}


// LOADSAVED JOBS //////////
// /////////////////////////


async function loadSavedJobs() {
  const container = document.getElementById('saved-jobs-list');
  const savedJobsCount = document.getElementById('saved-jobs-count');

  if (!container) return;

  try {
    const [savedResponse, applicationsResponse] = await Promise.all([
      fetch('/api/saved-jobs', { credentials: 'same-origin' }),
      fetch('/api/applications', { credentials: 'same-origin' })
    ]);

    if (!savedResponse.ok || !applicationsResponse.ok) {
      throw new Error('Could not load saved jobs.');
    }

    const savedData = await savedResponse.json();
    const applications = await applicationsResponse.json();

    if (!Array.isArray(savedData.savedJobs) || !Array.isArray(applications)) {
      throw new Error('Invalid server response.');
    }

    const savedJobs = savedData.savedJobs;
    const trackedJobIds = new Set(
      applications.map(app => String(app.jobId))
    );

    if (savedJobsCount) {
      savedJobsCount.textContent = savedJobs.length;
    }

    if (savedJobs.length === 0) {
      container.innerHTML = '<p class="empty-state">No saved jobs yet.</p>';
      return;
    }

    container.innerHTML = savedJobs.map(job => `
      <div class="job-item">
        <div class="job-info">
          <h3>${escapeHtml(job.title)}</h3>
          <p class="job-company">🏢 ${escapeHtml(job.company)}</p>
          <p class="job-details">
            📍 ${escapeHtml(job.location || 'Germany')}
            &nbsp;•&nbsp;
            📅 Start: ${escapeHtml(job.startDate || 'Not specified')}
          </p>
          <p class="job-field">${escapeHtml(job.field || '')}</p>
          <span class="job-source-badge">
            ${escapeHtml(getSourceLabel(job))}
          </span>
        </div>

        <div class="job-actions">
          <button
            class="details-btn saved-details-btn"
            data-reference="${escapeHtmlAttr(job.referenceNumber || '')}"
          >View Details</button>

          <a
            class="apply-btn"
            href="${safeUrlForAttribute(job.url, 'https://www.arbeitsagentur.de/jobsuche')}"
            target="_blank"
            rel="noopener noreferrer"
          >Apply ↗</a>

          <button
            class="track-saved-btn"
            data-job-id="${escapeHtmlAttr(job.id)}"
            ${trackedJobIds.has(String(job.id)) ? 'disabled' : ''}
          >${trackedJobIds.has(String(job.id)) ? 'Already Tracked' : '+ Track Ausbildung'}</button>

          <button
            class="remove-saved-btn"
            data-job-id="${escapeHtmlAttr(job.id)}"
          >Remove</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('.remove-saved-btn').forEach(button => {
      button.addEventListener('click', () => {
        removeSavedJob(button.dataset.jobId);
      });
    });

    container.querySelectorAll('.saved-details-btn').forEach(button => {
      button.addEventListener('click', () => {
        const referenceNumber = button.dataset.reference;
        if (referenceNumber) showJobDetails(referenceNumber);
      });
    });

    container.querySelectorAll('.track-saved-btn').forEach(button => {
      button.addEventListener('click', async () => {
        const jobId = button.dataset.jobId;
        const job = savedJobs.find(
          item => String(item.id) === String(jobId)
        );

        if (job) await trackJob(savedJobs, jobId);
      });
    });

  } catch (error) {
    console.error('Load saved jobs error:', error);
    container.innerHTML =
      '<p class="empty-state">Could not load saved jobs. Please refresh.</p>';
  }
}


// ////// REMOVED JOBS ///////

async function removeSavedJob(jobId) {
  try {
    const response = await fetch(
      `/api/saved-jobs/${encodeURIComponent(jobId)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin'
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Could not remove saved job.');
    }

    await loadSavedJobs();

  } catch (error) {
    console.error('Remove saved job error:', error);
    alert(error.message || 'Could not remove saved job.');
  }
}



function closeJobModal() {
  const modal = document.getElementById('job-modal');

  modal.classList.add('hidden');
  modal.innerHTML = '';
}

 async function trackJob(jobs, jobId) {
  const job = jobs.find((item) => item.id === jobId);

  if (!job) return;

  // Get current applications
  const response = await fetch('/api/applications');
  const applications = await response.json();


  // Check if this job is already tracked
  const alreadyTracked = applications.some(
    //(app) => app.jobId === job.id
    (app) => String(app.jobId) === String(job.id)
  );

  if (alreadyTracked) {
    alert('This job is already tracked.');
    return;
  }

    const newApplication = {
    jobId: job.id,
    company: job.company,
    role: job.title,
    dateApplied: new Date().toISOString().split('T')[0],
    deadline: null,
    status: 'applied',
    notes: `Found through ${job.source}.`
  };

  await fetch('/api/applications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(newApplication)
  });

  await loadApplications();

  alert(`${job.company} has been added to My Applications.`);
}


// ADD NEW FUNCTION //////////////////////

// ////////////////////////////////////


function exportApplications() {
  fetch('/api/applications')
    .then(response => response.json())
    .then(applications => {
      if (!Array.isArray(applications) || applications.length === 0) {
        alert('No applications to export.');
        return;
      }

      const headers = [
        'Company',
        'Role',
        'Date Applied',
        'Deadline',
        'Status',
        'Notes',
        'Last Updated'
      ];

      const rows = applications.map(app => [
        app.company || '',
        app.role || '',
        app.dateApplied || '',
        app.deadline || '',
        app.status || '',
        app.notes || '',
        app.lastUpdated || ''
      ]);

      const csv = [
        headers,
        ...rows
      ]
        .map(row =>
          row.map(value =>
            `"${String(value).replace(/"/g, '""')}"`
          ).join(',')
        )
        .join('\n');

      const blob = new Blob([csv], {
        type: 'text/csv;charset=utf-8;'
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = 'ausbildung-applications.csv';

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    })
    .catch(error => {
      console.error('EXPORT APPLICATIONS ERROR:', error);
      alert('Could not export applications.');
    });
}


// //////// BACKUP AND RESTORE APP
// ///////////////////////////////
function backupApplications() {
  fetch('/api/applications')
    .then(response => response.json())
    .then(applications => {
      if (!Array.isArray(applications)) {
        alert('No application data available.');
        return;
      }
      //   applications

      const backup = {
   app: 'Ausbildung Tracker',
   version: 1,
   exportedAt: new Date().toISOString(),
   applicationCount: applications.length,
   applications
   };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json' }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;

      const now = new Date();

       const backupTimestamp =
      now.toISOString()
    .replace(/:/g, '-')
    .replace(/\..+/, '');

   link.download =
     `ausbildung-tracker-backup-${backupTimestamp}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
      // CHANGES HERE
      showBackupStatus(
        'Applications backup downloaded successfully.',
         'success'
     );
    })
    .catch(error => {
      console.error('BACKUP ERROR:', error);
      alert('Could not create backup.');
    });
}


// RESTORE APP ////
// //////////////////

const restoreApplicationsBtn = document.getElementById(
  'restore-applications-btn'
);

const restoreApplicationsInput = document.getElementById(
  'restore-applications-input'
);

if (restoreApplicationsBtn && restoreApplicationsInput) {
  restoreApplicationsBtn.addEventListener('click', () => {
    restoreApplicationsInput.click();
  });

  restoreApplicationsInput.addEventListener('change', event => {
    const file = event.target.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const backup = JSON.parse(reader.result);

        if (
       backup.app !== 'Ausbildung Tracker' ||
       backup.version !== 1 ||
      !Array.isArray(backup.applications)
       ) {
      throw new Error('Invalid Ausbildung Tracker backup');
       }


        showRestorePreview(backup);
        const confirmed = confirm(
  `Restore ${backup.applications.length} applications?\n\n` +
  `Existing applications will not be deleted.`
);

if (!confirmed) {
  restoreApplicationsInput.value = '';
  return;
}

fetch('/api/applications')
  .then(response => response.json())
  .then(async existingApplications => {
    const existingIds = new Set(
      existingApplications.map(app => app.jobId)
    );


    const invalidApplications = backup.applications.filter(
    app => !validateApplication(app)
    );

    const validApplications = backup.applications.filter(
    app => validateApplication(app)
   );

   const newApplications = validApplications.filter(
   app => !existingIds.has(app.jobId)
    );

    if (invalidApplications.length > 0) {
    showBackupStatus(
    `${invalidApplications.length} invalid application(s) were skipped.`,
    'error'
     );
  }

    if (newApplications.length === 0) {
      alert('No new applications to restore.');
      return;
    }

    for (const application of newApplications) {
      await fetch('/api/applications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(application)
      });
    }

    //   'success'
       const skippedDuplicates =
       validApplications.length - newApplications.length;

      showBackupStatus(
        `Restore complete: ${newApplications.length} imported, ` +
        `${skippedDuplicates} duplicate(s) skipped, ` +
        `${invalidApplications.length} invalid application(s) skipped.`,
         'success'
     );

    await loadApplications();
  })
  .catch(error => {
    console.error('RESTORE APPLICATIONS ERROR:', error);
    alert('Could not restore applications.');
  })
  .finally(() => {
    restoreApplicationsInput.value = '';
  });


      } catch (error) {
        console.error('RESTORE FILE ERROR:', error);
        alert('Invalid backup file.');
      }
    };

    reader.readAsText(file);
  });
}

// ////////// RESTORE PREVIEW
// //////////////////////////
function showRestorePreview(backup) {
  const preview = document.getElementById(
    'restore-backup-preview'
  );

  if (!preview) return;

    const createdDate = new Date(backup.exportedAt);
  const createdText = Number.isNaN(createdDate.getTime())
    ? 'Unknown'
    : createdDate.toLocaleString();

  const applicationCount = Number.isSafeInteger(backup.applicationCount)
    && backup.applicationCount >= 0
    ? backup.applicationCount
    : 'Unknown';

  preview.innerHTML = `
    <strong>Backup Preview</strong>
    <p>
      Created:
      ${createdText}
    </p>
    <p>
      Applications:
      ${applicationCount}
    </p>
  `;

  preview.classList.remove('hidden');
}

// Company Appli stats///////////
//

function renderCompanyApplicationStats(applications) {
  const container = document.getElementById(
    'company-application-stats'
  );

  if (!container) return;

  if (!applications.length) {
    container.innerHTML =
      '<p class="empty-state">No application data yet.</p>';
    return;
  }

  const companyCounts = {};

  applications.forEach(app => {
    const company = app.company || 'Unknown Company';

    companyCounts[company] =
      (companyCounts[company] || 0) + 1;
  });

  const sortedCompanies = Object.entries(companyCounts)
    .sort((a, b) => b[1] - a[1]);

  container.innerHTML = sortedCompanies
    .map(([company, count]) => `
      <div class="company-stat-row">
        <span>${escapeHtml(company)}</span>
        <strong>${count}</strong>
      </div>
    `)
    .join('');
}


// /////////
function renderApplicationStatusStats(applications) {
  const container = document.getElementById(
    'application-status-stats'
  );

  if (!container) return;

  if (!applications.length) {
    container.innerHTML =
      '<p class="empty-state">No application data yet.</p>';
    return;
  }

  const statuses = {
    applied: 0,
    interview: 0,
    offer: 0,
    rejected: 0
  };

  applications.forEach(app => {
    const status = String(app.status || '').toLowerCase();

    if (Object.prototype.hasOwnProperty.call(statuses, status)) {
      statuses[status]++;
    }
  });

  container.innerHTML = Object.entries(statuses)
    .map(([status, count]) => `
      <div class="status-stat-row">
        <span>${status.charAt(0).toUpperCase() + status.slice(1)}</span>
        <strong>${count}</strong>
      </div>
    `)
    .join('');
}

// ////////////////////////// JOB SEARCH URL //////
//////////////////////
function updateJobSearchUrl() {
  const params = new URLSearchParams();

  const keyword = document.getElementById('job-search')?.value.trim();
  const field = document.getElementById('field-filter')?.value;
  const location = document.getElementById('location-filter')?.value.trim();
  const year = document.getElementById('year-filter')?.value;
  const source = document.getElementById('job-source')?.value;

  if (keyword) params.set('keyword', keyword);
  if (field) params.set('field', field);
  if (location) params.set('location', location);
  if (year) params.set('year', year);
  if (source && source !== 'all') params.set('source', source);

  const query = params.toString();

  window.history.replaceState(
    {},
    '',
    query ? `?${query}` : window.location.pathname
  );
}


// ///////////////// RESTORE JOB URL//////
// ////////////////////////////////////////
function restoreJobSearchFromUrl() {
  const params = new URLSearchParams(window.location.search);

  const keyword = document.getElementById('job-search');
  const field = document.getElementById('field-filter');
  const location = document.getElementById('location-filter');
  const year = document.getElementById('year-filter');
  const source = document.getElementById('job-source');

  if (keyword) keyword.value = params.get('keyword') || '';
  if (field) field.value = params.get('field') || '';
  if (location) location.value = params.get('location') || '';
  if (year) year.value = params.get('year') || '';
  if (source) source.value = params.get('source') || 'all';
}


// //// SHOW MESSAGE OF BACKUP ///
// //////////////////////////////////
function showBackupStatus(message, type = 'success') {
  const status = document.getElementById('application-backup-status');

  if (!status) return;

  status.textContent = message;
  status.className = `backup-status ${type}`;

  setTimeout(() => {
    status.textContent = '';
    status.className = 'backup-status';
  }, 4000);
}

// VALIDATION APP///////
// /////////////////
function validateApplication(application) {
  return (
    application &&
    typeof application === 'object' &&
    typeof application.jobId === 'string' &&
    application.jobId.trim() !== '' &&
    typeof application.company === 'string' &&
    typeof application.role === 'string'
  );
}


// //////////////////  JOB NOTIFICATION ///////////
// /////////////////////////////

let jobAlertsCache = [];

async function loadJobAlerts() {
  try {
    const response = await fetch('/api/job-alerts', {
      credentials: 'same-origin'
    });

    if (!response.ok) {
      throw new Error('Could not load job alerts.');
    }

    const data = await response.json();
    jobAlertsCache = Array.isArray(data.alerts) ? data.alerts : [];
    renderJobAlerts();
    return jobAlertsCache;
  } catch (error) {
    console.error('JOB ALERT LOAD ERROR:', error);
    return null;
  }
}

function getJobAlerts() {
  return jobAlertsCache;
}

async function createJobAlert() {
  const newAlert = {
    keyword: document.getElementById('job-search')?.value.trim() || '',
    field: document.getElementById('field-filter')?.value || '',
    location: document.getElementById('location-filter')?.value.trim() || '',
    year: document.getElementById('year-filter')?.value || '',
    source: document.getElementById('job-source')?.value || 'all'
  };

  if (
    !newAlert.keyword &&
    !newAlert.field &&
    !newAlert.location &&
    !newAlert.year
  ) {
    window.alert('Set at least one search filter before creating an alert.');
    return;
  }

  try {
    const response = await fetch('/api/job-alerts', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alert: newAlert })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Could not create job alert.');
    }

    await loadJobAlerts();
    window.alert('Job alert created successfully.');
  } catch (error) {
    console.error('JOB ALERT CREATE ERROR:', error);
    window.alert(error.message || 'Could not create job alert.');
  }
}

function renderJobAlerts() {
  const container = document.getElementById('job-alerts-list');
  if (!container) return;

  const alerts = getJobAlerts();

  if (!alerts.length) {
    container.innerHTML = `
      <p class="empty-state">No job alerts created yet.</p>
    `;
    return;
  }

  container.innerHTML = alerts.map(alert => `
    <div class="job-alert-card">
      <h3>
        ${escapeHtml(
          alert.keyword ||
          alert.field ||
          alert.location ||
          'Ausbildung Jobs'
        )}
      </h3>

      <p>
        ${[
          alert.location,
          alert.field,
          alert.year
        ].filter(Boolean).map(value => escapeHtml(value)).join(' · ')}
      </p>

      <div class="job-actions">
        <button
          class="primary-btn run-job-alert"
          data-alert-id="${escapeHtmlAttr(alert.id)}"
          type="button"
        >Run Alert</button>

        <button
          class="secondary-btn delete-job-alert"
          data-alert-id="${escapeHtmlAttr(alert.id)}"
          type="button"
        >Delete</button>
      </div>
    </div>
  `).join('');
}

document.addEventListener('click', async event => {
  const createButton = event.target.closest('#create-job-alert-btn');

  if (createButton) {
    await createJobAlert();
    return;
  }

  const deleteButton = event.target.closest('.delete-job-alert');

  if (deleteButton) {
    try {
      const response = await fetch(
        `/api/job-alerts/${encodeURIComponent(deleteButton.dataset.alertId)}`,
        {
          method: 'DELETE',
          credentials: 'same-origin'
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Could not delete job alert.');
      }

      await loadJobAlerts();
    } catch (error) {
      console.error('JOB ALERT DELETE ERROR:', error);
      window.alert(error.message || 'Could not delete job alert.');
    }

    return;
  }

  const runButton = event.target.closest('.run-job-alert');

  if (runButton) {
    const alert = getJobAlerts().find(
      item => item.id === runButton.dataset.alertId
    );

    if (!alert) return;

    document.getElementById('job-search').value = alert.keyword || '';
    document.getElementById('field-filter').value = alert.field || '';
    document.getElementById('location-filter').value = alert.location || '';
    document.getElementById('year-filter').value = alert.year || '';
    document.getElementById('job-source').value = alert.source || 'all';

    loadJobs();
  }
});

async function checkJobAlerts() {
  const alerts = await loadJobAlerts();

  if (!alerts || !alerts.length) return;

  for (const alert of alerts) {
    try {
      const params = new URLSearchParams({
        keyword: alert.keyword || '',
        field: alert.field || '',
        location: alert.location || '',
        source: alert.source || 'all',
        page: '1',
        size: '20'
      });

      const response = await fetch(`/api/jobs?${params.toString()}`);

      if (!response.ok) continue;

      let jobs = await response.json();

      if (!Array.isArray(jobs)) continue;

      if (alert.year) {
        jobs = jobs.filter(job =>
          (job.startDate || '').startsWith(alert.year)
        );
      }

      const currentJobIds = jobs.map(job => job.id).filter(Boolean);
      const checkedAt = new Date().toISOString();

      // First check establishes a baseline without sending notifications.
      if (!Array.isArray(alert.lastMatchedJobIds)) {
        alert.lastMatchedJobIds = currentJobIds;
        alert.lastCheckedAt = checkedAt;
      } else {
        const previousJobIds = alert.lastMatchedJobIds;

        const newMatchingJobs = jobs.filter(
          job => job.id && !previousJobIds.includes(job.id)
        );

        if (newMatchingJobs.length > 0) {
          notifyAboutNewAlertJobs(alert, newMatchingJobs);
        }

        alert.lastMatchedJobIds = currentJobIds;
        alert.lastCheckedAt = checkedAt;
      }

      const updateResponse = await fetch(
        `/api/job-alerts/${encodeURIComponent(alert.id)}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lastMatchedJobIds: alert.lastMatchedJobIds,
            lastCheckedAt: alert.lastCheckedAt
          })
        }
      );

      if (!updateResponse.ok) {
        console.error('Could not save job alert check history:', alert.id);
      }
    } catch (error) {
      console.error('JOB ALERT CHECK ERROR:', error);
    }
  }

  await loadJobAlerts();
}

// /////// CREATE NOTIFICATION //////
function notifyAboutNewAlertJobs(alert, jobs) {
  if (!jobs.length) return;

  const count = jobs.length;
  const firstJob = jobs[0];


  const title =
    count === 1
      ? '🆕 New Ausbildung Job'
      : `🆕 ${count} New Ausbildung Jobs`;

  const message =
    count === 1
      ? `${firstJob.title} — ${firstJob.company}`
      : `${firstJob.title} — and ${count - 1} more matching jobs`;

  addNotification({
    title,
    message,
    type: 'job',
    jobId: firstJob.id
  });

}

// ///////////// HERE GET NOTIFICATION /////////
// /////////////////////////////////////////
// ////////// HERE NEW START ////////////////

let notificationsCache = [];

async function loadNotifications() {
  try {
    const response = await fetch('/api/notifications', {
      credentials: 'same-origin'
    });

    if (!response.ok) {
      throw new Error('Could not load notifications.');
    }

    const data = await response.json();
    notificationsCache = Array.isArray(data.notifications)
      ? data.notifications
      : [];

    renderNotifications();
    return notificationsCache;
  } catch (error) {
    console.error('NOTIFICATION LOAD ERROR:', error);
    return null;
  }
}

function getNotifications() {
  return notificationsCache;
}

async function addNotification({
  title,
  message,
  type = 'info',
  jobId = null
}) {
  const notification = {
    title,
    message,
    type,
    jobId
  };

  try {
    const response = await fetch('/api/notifications', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notification)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Could not create notification.');
    }

    await loadNotifications();

    if (data.notification) {
      showBrowserNotification(data.notification);
    }
  } catch (error) {
    console.error('NOTIFICATION CREATE ERROR:', error);
  }
}

function showBrowserNotification(notification) {
  if (
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return;
  }

  try {
    const browserNotification = new Notification(
      notification.title,
      {
        body: notification.message,
        tag: notification.id,
        icon: '/favicon.ico'
      }
    );

    browserNotification.onclick = () => {
      window.focus();

      if (notification.jobId) {
        const job = allJobs.find(
          item => item.id === notification.jobId
        );

        if (job) {
          showJobDetails(job.referenceNumber || job.id);
        }
      }

      browserNotification.close();
    };
  } catch (error) {
    console.error('Browser notification error:', error);
  }
}

function renderNotifications() {
  const list = document.getElementById('notification-list');
  const count = document.getElementById('notification-count');
  const panelCount = document.getElementById('notification-panel-count');

  if (!list || !count || !panelCount) return;

  const notifications = getNotifications();

  const unreadCount = notifications.filter(
    notification => !notification.read
  ).length;

  if (unreadCount > 0) {
    count.textContent = unreadCount > 99 ? '99+' : unreadCount;
    count.classList.remove('hidden');
  } else {
    count.classList.add('hidden');
  }

  panelCount.textContent = `${unreadCount} unread`;

  if (!notifications.length) {
    list.innerHTML = `
      <div class="notification-empty">
        No notifications yet.
      </div>
    `;
    return;
  }

  list.innerHTML = notifications.map(notification => `
    <div
      class="notification-item ${
        notification.read ? 'read' : 'unread'
      }"
      data-notification-id="${escapeHtmlAttr(notification.id)}"
    >
      <div class="notification-item-icon">
        ${notification.type === 'job' ? '🆕' : '🔔'}
      </div>

      <div class="notification-item-content">
        <strong>${escapeHtml(notification.title)}</strong>
        <p>${escapeHtml(notification.message)}</p>
        <small>${new Date(notification.createdAt).toLocaleString()}</small>
      </div>

      <button
        type="button"
        class="delete-notification-btn"
        data-notification-id="${escapeHtmlAttr(notification.id)}"
        aria-label="Delete notification"
        title="Delete notification"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 6h18"></path>
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
          <line x1="10" y1="11" x2="10" y2="17"></line>
          <line x1="14" y1="11" x2="14" y2="17"></line>
        </svg>
      </button>
    </div>
  `).join('');
}

// /////
async function requestBrowserNotificationPermission() {
  if (!('Notification' in window)) {
    alert(
      'Your browser does not support notifications.'
    );
    return;
  }

  const permission =
    await Notification.requestPermission();

  if (permission === 'granted') {
      await addNotification({
      title: 'Notifications Enabled',
      message:
        'Ausbildung Tracker can now notify you about new job alerts.',
      type: 'info'
    });
  }

  updateNotificationPermissionUI();
}

function updateNotificationPermissionUI() {
  const button =
    document.getElementById(
      'enable-browser-notifications'
    );

  if (!button || !('Notification' in window)) {
    return;
  }

  if (Notification.permission === 'granted') {
    button.textContent =
      '✓ Browser Notifications Enabled';

    button.disabled = true;
  }

  if (Notification.permission === 'denied') {
    button.textContent =
      'Notifications Blocked';

    button.disabled = true;
  }
}


// ///////
const notificationBtn =
  document.getElementById('notification-btn');

const notificationPanel =
  document.getElementById('notification-panel');

if (notificationBtn && notificationPanel) {
  notificationBtn.addEventListener('click', event => {
    event.stopPropagation();

    const isHidden =
      notificationPanel.classList.contains('hidden');

    notificationPanel.classList.toggle(
      'hidden'
    );

    notificationBtn.setAttribute(
      'aria-expanded',
      String(isHidden)
    );

    if (isHidden) {
      renderNotifications();
    }
  });
}
// ////////// ALSO LISTNER ///////
document.addEventListener('click', event => {
  const panel =
    document.getElementById('notification-panel');

  const button =
    document.getElementById('notification-btn');

  if (!panel || !button) return;

  if (
    !panel.contains(event.target) &&
    !button.contains(event.target)
  ) {
    panel.classList.add('hidden');
    button.setAttribute(
      'aria-expanded',
      'false'
    );
  }
});


document.getElementById('mark-notifications-read')?.addEventListener('click', async () => {
  try {
    const response = await fetch('/api/notifications', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'read-all' })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not mark notifications as read.');
    }

    await loadNotifications();
  } catch (error) {
    console.error('MARK NOTIFICATIONS ERROR:', error);
  }
});

document.addEventListener('click', async event => {
  const deleteButton = event.target.closest('.delete-notification-btn');
  if (!deleteButton) return;

  event.stopPropagation();

  const id = deleteButton.getAttribute('data-notification-id');
  if (!id) return;

  try {
    const response = await fetch(
      `/api/notifications/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin'
      }
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not delete notification.');
    }

    await loadNotifications();
  } catch (error) {
    console.error('DELETE NOTIFICATION ERROR:', error);
  }
});

document.addEventListener('click', async event => {
  const item = event.target.closest('.notification-item');
  if (!item || event.target.closest('.delete-notification-btn')) return;

  const id = item.getAttribute('data-notification-id');
  if (!id) return;

  const notification = notificationsCache.find(entry => entry.id === id);
  if (!notification || notification.read) return;

  try {
    const response = await fetch(
      `/api/notifications/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: true })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not update notification.');
    }

    await loadNotifications();
  } catch (error) {
    console.error('UPDATE NOTIFICATION ERROR:', error);
  }
});


const enableBrowserNotifications =
  document.getElementById(
    'enable-browser-notifications'
  );

if (enableBrowserNotifications) {
  enableBrowserNotifications.addEventListener(
    'click',
    requestBrowserNotificationPermission
  );
}

updateNotificationPermissionUI();
loadNotifications();
// ///////////////  COMPANY PROFILE /////////
/////////////////////////////////////////////
async function showCompanyProfile(companyName) {
  const section =
    document.getElementById('company-profile-section');

  const name =
    document.getElementById('company-profile-name');

  const summary =
    document.getElementById('company-profile-summary');

  const jobsContainer =
    document.getElementById('company-profile-jobs');

  const applicationsContainer =
    document.getElementById('company-profile-applications');

  if (!section) return;

  const companyJobs = allJobs.filter(job =>
    (job.company || '').trim().toLowerCase() ===
    companyName.trim().toLowerCase()
  );

  name.textContent = companyName;

  summary.innerHTML = `
           <div class="company-profile-summary">
  <div class="company-profile-left">
    <svg class="company-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"></path>
      <path d="M6 12H4a2 2 0 0 0-2 2v8"></path>
      <path d="M18 9h2a2 2 0 0 1 2 2v11"></path>
      <path d="M10 6h4"></path>
      <path d="M10 10h4"></path>
      <path d="M10 14h4"></path>
      <path d="M10 18h4"></path>
    </svg>
    <span class="company-name">${escapeHtml(companyName || 'Unternehmensprofil')}</span>
  </div>

  <div class="company-profile-right">
    <span class="company-jobs-badge">
      ${companyJobs.length} ${companyJobs.length === 1 ? 'Ausbildung Stellenangebot' : 'Ausbildung Stellenangebote'}
    </span>
  </div>
</div>
  `;

  jobsContainer.innerHTML = companyJobs.length
    ? companyJobs.map(job => `
        <div class="job-card">
          <h3>${escapeHtml(job.title || 'Ausbildung')}</h3>

          <p>
            <strong>Location:</strong>
            ${escapeHtml(job.location || 'Unknown')}
          </p>

          <p>
            <strong>Field:</strong>
            ${escapeHtml(job.field || 'Not specified')}
          </p>

          <p>
            <strong>Start:</strong>
            ${escapeHtml(job.startDate || 'Not specified')}
          </p>

          <div class="job-actions">
            <button
  type="button"
  class="primary-btn details-btn"
  data-reference="${escapeHtmlAttr(
    job.sourceType === 'AUSBILDUNG'
      ? job.id
      : (job.referenceNumber || job.id)
  )}"
>
  View Details
</button>

            <a
              class="secondary-btn"
              href="${safeUrlForAttribute(job.url)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              Apply
            </a>
          </div>
        </div>
      `).join('')
    : '<p class="empty-state">No current listings found.</p>';

  try {
    const response = await fetch('/api/applications');
    const applications = await response.json();

    const companyApplications = applications.filter(application =>
      (application.company || '').trim().toLowerCase() ===
      companyName.trim().toLowerCase()
    );

    applicationsContainer.innerHTML =
      companyApplications.length
        ? companyApplications.map(application => `
            <div class="company-application-row">
              <strong>${escapeHtml(application.role || '')}</strong>
              <span>${escapeHtml(application.status || '')}</span>
            </div>
          `).join('')
        : '<p class="empty-state">No applications to this company.</p>';

  } catch (error) {
    console.error('COMPANY PROFILE ERROR:', error);
    applicationsContainer.innerHTML =
      '<p class="empty-state">Could not load applications.</p>';
  }

  section.classList.remove('hidden');
}

// ///////// HERE IS THE COMPANY PROFILE LISTNER //////

document.addEventListener('click', event => {
  const companyButton =
    event.target.closest('.company-link');

  if (!companyButton) return;

  showCompanyProfile(
    companyButton.dataset.company
  );
});
//   ALSO BACK TO JOBS LISTNER ///
const backToJobs =
  document.getElementById('back-to-jobs-from-company');

if (backToJobs) {
  backToJobs.addEventListener('click', () => {
    document
      .getElementById('company-profile-section')
      ?.classList.add('hidden');

    document
      .getElementById('jobs-section')
      ?.classList.remove('hidden');
  });
}


// ////////// SETTING & PREFERENCE
// //////////////////////////////////////

// History Status //
function addStatusHistory(application, newStatus) {
  const today = new Date().toISOString().split('T')[0];

  if (!Array.isArray(application.statusHistory)) {
    application.statusHistory = [];
  }

  const lastEntry =
    application.statusHistory[
      application.statusHistory.length - 1
    ];

  // Don't add duplicate history entries
  if (lastEntry && lastEntry.status === newStatus) {
    return application.statusHistory;
  }

  application.statusHistory.push({
    status: newStatus,
    date: today
  });

  return application.statusHistory;
}


////////////  VIEW JOBS USER /////////////


async function loadRecentlyViewed() {
  try {
    const response = await fetch('/api/recently-viewed');

    if (!response.ok) {
      throw new Error('Could not load recently viewed jobs.');
    }

    const data = await response.json();

    recentlyViewedCache = Array.isArray(data.jobs)
      ? data.jobs.slice(0, 5)
      : [];

    renderRecentlyViewed();
    renderJobs(allJobs);

  } catch (error) {
    console.error('Recently viewed loading error:', error);
  }
}

function renderRecentlyViewed() {
  const container = document.getElementById('recently-viewed-list');

  if (!container) return;

  if (!recentlyViewedCache.length) {
    container.innerHTML = `
      <p class="empty-state">
        No recently viewed jobs yet.
      </p>
    `;
    return;
  }

  container.innerHTML = recentlyViewedCache.map(job => `
    <div class="job-card">
      <h3>${escapeHtml(job.title || 'Ausbildung')}</h3>

      <p><strong>Company:</strong> ${escapeHtml(job.company || 'Unknown')}</p>

      <p><strong>Location:</strong> ${escapeHtml(job.location || 'Unknown')}</p>

      <p><strong>Start:</strong> ${escapeHtml(job.startDate || 'Not specified')}</p>

      <button
        type="button"
        class="primary-btn details-btn"
        data-reference="${escapeHtmlAttr(
          job.sourceType === 'AUSBILDUNG'
            ? job.id
            : (job.referenceNumber || job.id)
        )}"
      >
        View Details
      </button>
    </div>
  `).join('');
}

async function saveRecentlyViewedJob(job) {
  if (!job || !job.id) return;

  try {
    const response = await fetch('/api/recently-viewed', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ job })
    });

    if (!response.ok) {
      throw new Error('Could not save recently viewed job.');
    }

    await loadRecentlyViewed();

  } catch (error) {
    console.error('Recently viewed saving error:', error);
  }
}

// ////////////////////// NEW JOB  SINCE LAST VISIT ///////////
// //////////////////////////////////////////////////////////////
async function loadSeenJobs() {
  if (seenJobsLoadPromise) return seenJobsLoadPromise;

  seenJobsLoadPromise = (async () => {
    try {
      const response = await fetch('/api/seen-jobs');

      if (!response.ok) {
        throw new Error('Could not load seen jobs.');
      }

      const data = await response.json();

      seenJobIds = new Set(
        Array.isArray(data.jobIds)
          ? data.jobIds.map(String)
          : []
      );

      seenJobsLoaded = true;

    } catch (error) {
      console.error('Seen jobs loading error:', error);
      seenJobsLoadPromise = null;
      throw error;
    }
  })();

  return seenJobsLoadPromise;
}

function isJobNew(job) {
  if (!job?.id) return false;

  return newJobIdsForSession.has(String(job.id));
}

async function recordDisplayedJobsAsSeen(jobs) {
  if (!seenJobsLoaded || !Array.isArray(jobs)) return;

  const idsToRecord = [];

  jobs.forEach(job => {
    if (!job?.id) return;

    const id = String(job.id);

    if (!seenJobIds.has(id) && !pendingSeenJobIds.has(id)) {
      newJobIdsForSession.add(id);
      pendingSeenJobIds.add(id);
      idsToRecord.push(id);
    }
  });

  if (!idsToRecord.length) return;

  try {
    const response = await fetch('/api/seen-jobs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ jobIds: idsToRecord })
    });

    if (!response.ok) {
      throw new Error('Could not record seen jobs.');
    }

    idsToRecord.forEach(id => {
      seenJobIds.add(id);
      pendingSeenJobIds.delete(id);
    });

  } catch (error) {
    idsToRecord.forEach(id => pendingSeenJobIds.delete(id));
    console.error('Seen jobs saving error:', error);
  }
}

/// Helper FUNCTION //
function formatDate(dateString) {
  if (!dateString) return '';

  const date = new Date(dateString);

  if (isNaN(date.getTime())) {
    return dateString;
  }

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}


function getDeadlineStatus(deadline) {
  if (!deadline) {
    return 'no-deadline';
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const deadlineDate = new Date(deadline);
  deadlineDate.setHours(0, 0, 0, 0);

  const difference =
    deadlineDate.getTime() - today.getTime();

  const daysLeft =
    Math.ceil(difference / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return 'overdue';
  }

  if (daysLeft <= 3) {
    return 'urgent';
  }

  return 'normal';
}


// ////////////////// GET START DATE //////////
/////////////////////////////////////////////
// ////////////////////// IN THE FUTURE WE CAN REMOVE THIS ////////////
function getStartDateStatus(startDate) {
  if (!startDate) return '';

  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) return '';

  const today = new Date();

  start.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  const diffMs = start - today;
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (days > 0) {
    return `🟢 Starts in ${days} day${days === 1 ? '' : 's'}`;
  }

  if (days === 0) {
    return '🟢 Starts today';
  }

  const elapsed = Math.abs(days);

  return `🔵 Started ${elapsed} day${elapsed === 1 ? '' : 's'} ago`;
}


// --------------------------------------------------------
// -------
// Render the list of applications into the page
// ---------------------------------------------------------------


let currentApplicationStatus = 'all';
let currentApplicationSort = 'deadline';
let currentApplicationSearch = '';
let currentJobSource = 'all';

function filterAndSortApplications(applications) {

  let result = [...applications];

  // Filter by status
  if (currentApplicationStatus !== 'all') {
    result = result.filter(
      app => app.status === currentApplicationStatus
    );
  }

  // Search
  if (currentApplicationSearch.trim() !== '') {
    const search = currentApplicationSearch.toLowerCase();

    result = result.filter(app =>
      app.company.toLowerCase().includes(search) ||
      app.role.toLowerCase().includes(search)
    );
  }

  // Sort
  if (currentApplicationSort === 'deadline') {

    result.sort((a, b) => {

      if (!a.deadline) return 1;
      if (!b.deadline) return -1;

      return new Date(a.deadline) - new Date(b.deadline);
    });

  } else if (currentApplicationSort === 'newest') {

    result.sort((a, b) =>
      new Date(b.dateApplied) -
      new Date(a.dateApplied)
    );

  } else if (currentApplicationSort === 'company') {

    result.sort((a, b) =>
      a.company.localeCompare(b.company)
    );
  }

  return result;
}


async function updateApplicationQuickStatus(jobId, status) {
  try {
    const applications = await fetch('/api/applications').then(response => {
      if (!response.ok) throw new Error('Could not load applications');
      return response.json();
    });

    const application = applications.find(app => app.jobId === jobId);

    if (!application) {
      throw new Error(`Application not found for job: ${jobId}`);
    }

    const response = await fetch(`/api/applications/${application.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
  status
      })
    });

    if (!response.ok) {
      throw new Error('Failed to update application status');
    }

    await loadApplications();

  } catch (error) {
    console.error('QUICK STATUS ERROR:', error);
    alert('Could not update application status.');
  }
}


    function renderApplications(applications) {


    if (applications.length === 0) {
    listContainer.innerHTML = `
      <p class="empty-state">
        No applications yet. Add your first one above!
      </p>
    `;
    return;
  }


  // Sort by deadline so the most urgent one shows first

  const sorted = filterAndSortApplications(applications);


  listContainer.innerHTML = sorted.map((app) => `
    <div class="app-item" data-id="${escapeHtmlAttr(app.id)}">
      <div class="app-item-top">
  <div>
    <h3>${escapeHtml(app.company)}</h3>
    <p class="application-role">
      ${escapeHtml(app.role)}
    </p>
  </div>

  <span class="badge ${getSafeApplicationStatus(app.status)}">
  ${escapeHtml(getSafeApplicationStatus(app.status))}
</span>
</div>

      <div class="application-dates">

  ${
    app.dateApplied
      ? `
        <span class="date-applied">
          📅 Applied: ${formatDate(app.dateApplied)}
        </span>
      `
      : ''
  }

  ${
    app.deadline
      ? `
        <span class="deadline ${getDeadlineStatus(app.deadline)}">
          ${
            getDeadlineStatus(app.deadline) === 'overdue'
              ? '🔴'
              : getDeadlineStatus(app.deadline) === 'urgent'
                ? '⚠️'
                : '⏰'
          }

          Deadline: ${formatDate(app.deadline)}
        </span>
      `
      : ''
  }

  <p class="application-updated">
  🔄 Updated: ${escapeHtml(
    app.lastUpdated ||
    app.dateApplied ||
    'Not available'
  )}
</p>






</div>

      ${app.notes ? `<p class="notes">${escapeHtml(app.notes)}</p>` : ''}
      <div class="app-item-actions">



        <button class="icon-btn view-job-btn">View Job</button>
        <button class="icon-btn view-app-btn">View</button>
        <button class="icon-btn edit-btn">Edit</button>
        <button class="icon-btn delete-btn">Delete</button>
      </div>

    <div class="quick-status-actions">
  <button class="quick-status-btn" data-id="${escapeHtmlAttr(app.jobId)}" data-status="interview">
    Interview
  </button>

  <button class="quick-status-btn" data-id="${escapeHtmlAttr(app.jobId)}" data-status="offer">
    Offer
  </button>

  <button class="quick-status-btn" data-id="${escapeHtmlAttr(app.jobId)}" data-status="rejected">
    Rejected
  </button>
</div>





    </div>











  `).join('');

  function renderStatusHistory(application) {
  if (
    !Array.isArray(application.statusHistory) ||
    application.statusHistory.length === 0
  ) {
    return '';
  }

  return `
    <div class="status-history">
      <strong>📋 Status History</strong>

      <div class="status-history-list">
        ${application.statusHistory.map((entry) => `
          <div class="status-history-item">
            <span class="status-history-status">
              ${escapeHtml(entry.status)}
            </span>

            <span class="status-history-date">
              ${escapeHtml(entry.date)}
            </span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

renderApplicationAnalytics(applications);
renderMonthlyAnalytics(applications);
renderCompanyAnalytics(applications);
// HERE We Can add this above and change the status!


        // ///////////////////////////////////////////////////////////////
        // ///////////////////////////////////////////////////////////
        // HERE ONLY LISTENER////////////////////////////

  // Attach event listeners after rendering (since these elements are new)
  document.querySelectorAll('.status-select').forEach((select) => {
    select.addEventListener('change', (e) => {
      const id = e.target.closest('.app-item').dataset.id;
      updateStatus(id, e.target.value);
    });
  });

  // CurrentListner
  const applicationSearch =
  document.getElementById('application-search');

  document
  .getElementById('application-status-filter')
  .addEventListener('change', (event) => {
    currentApplicationStatus = event.target.value;
    loadApplications();
  });


  // //////// UPDATE STATUS
  // ///////////////////////
  document.querySelectorAll('.quick-status-btn').forEach(button => {
  button.addEventListener('click', () => {
    updateApplicationQuickStatus(
      button.dataset.id,
      button.dataset.status
    );
  });
});

applicationSearch.addEventListener('input', async (event) => {
  currentApplicationSearch = event.target.value;

  const response = await fetch('/api/applications');
  const applications = await response.json();


  renderApplications(applications);
});

//     HERE IS THE ALL BUTTON WHICH USED IN MY APPLICATION
//
document.querySelectorAll('.view-job-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    const id = e.target.closest('.app-item').dataset.id;

    const application = applications.find(
      app => String(app.id) === String(id)
    );

    if (!application || !application.jobId) {
      alert('Original job information is not available.');
      return;
    }

    // Convert: ba-16818-100867864-S
    // Into:   16818-100867864-S
    const referenceNumber = application.jobId.replace(/^ba-/, '');

    showJobDetails(referenceNumber);
  });
});


// ADD NEW FUNCTION LISTENER
const exportApplicationsBtn = document.getElementById(
  'export-applications-btn'
);

if (exportApplicationsBtn) {
  exportApplicationsBtn.addEventListener(
    'click',
    exportApplications
  );
}


// BACKUP LISTNER
// //////////////////
const backupApplicationsBtn = document.getElementById(
  'backup-applications-btn'
);

if (backupApplicationsBtn) {
  backupApplicationsBtn.addEventListener(
    'click',
    backupApplications
  );
}


//  ////////////  ADD LISTENER FOR CARD BACKUP PREVIEW

document.addEventListener('click', (e) => {
  const previewCard = document.getElementById('restore-backup-preview');
  const barContainer = document.querySelector('.applications-bar-container');

  if (previewCard && !barContainer.contains(e.target)) {
    previewCard.classList.add('hidden');
  }
});

// ////////////////////////////// CLEAR LISTENER BUTTON /////////
// //////////////////////
if (clearRecentlyViewedBtn) {
  clearRecentlyViewedBtn.addEventListener('click', async () => {
    try {
      const response = await fetch('/api/recently-viewed', {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Could not clear recently viewed jobs.');
      }

      recentlyViewedCache = [];
      renderRecentlyViewed();
      renderJobs(allJobs);

    } catch (error) {
      console.error('Clear recently viewed error:', error);
      alert('Could not clear recently viewed jobs. Please try again.');
    }
  });
}

// //////////////////////////////////////////////

  document.querySelectorAll('.view-app-btn').forEach((btn) => {

  btn.addEventListener('click', (e) => {

    const id =
      e.target.closest('.app-item').dataset.id;

    const application =
      applications.find(
        app => String(app.id) === String(id)
      );

    if (!application) return;

    viewApplication(application);
  });

});

    // Edit application
  document.querySelectorAll('.edit-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {

      const id = e.target.closest('.app-item').dataset.id;

      const application = applications.find(
        app => String(app.id) === String(id)
      );

      if (!application) return;

      editApplication(application);
    });
  });


  document.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = e.target.closest('.app-item').dataset.id;
      deleteApplication(id);
    });
  });
}


// 2nD EDIT APPLICATION //
// ---------------------------------------------------------------
//ADD SHORCUT TO THE USER TO MAKE BEST EXPERIENCE
// ---------------------------------------------------------------
document.addEventListener('keydown', event => {
  // Ctrl/Cmd + K → focus job search
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();

    const searchInput = document.getElementById('job-search');

    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  }

  // Escape → close open modal
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal:not(.hidden)').forEach(modal => {
      modal.classList.add('hidden');
    });
  }
});

// ---------------------------------------------------------------
// Add a new application (form submit)
// ---------------------------------------------------------------
form.addEventListener('submit', async (e) => {
  e.preventDefault();

      const newApp = {
    company: document.getElementById('company').value,
    role: document.getElementById('role').value,
    dateApplied: document.getElementById('dateApplied').value,
    deadline: document.getElementById('deadline').value,
    status: document.getElementById('status').value,
    notes: document.getElementById('notes').value,
  };

  await fetch('/api/applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newApp),
  });

  form.reset();
  loadApplications();
});


// /////////////////////// JUST FUNCTIONS ////////////////////////////////////////////////////////////////////////////////////
// //////////////////////////////////////////////////////////////////////////////////////////////////

// ---------------------------------------------------------------
// Update just the status of an application
// ---------------------------------------------------------------
async function updateStatus(id, status) {
  try {
    const applicationsResponse = await fetch('/api/applications');

    if (!applicationsResponse.ok) {
      throw new Error('Could not load applications.');
    }

    const applications = await applicationsResponse.json();

    const application = applications.find(
      app => String(app.id) === String(id)
    );

    if (!application) {
      throw new Error('Application not found.');
    }

    const response = await fetch(`/api/applications/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status })
    });

    if (!response.ok) {
      throw new Error('Could not update application status.');
    }

    await loadApplications();

  } catch (error) {
    console.error('STATUS UPDATE ERROR:', error);
    alert('Could not update application status.');
  }
}
// ---------------------------------------------------------------
// Delete an application
// ---------------------------------------------------------------


async function deleteApplication(id) {
  const confirmed = confirm(
  'Are you sure you want to delete this application?'
);

if (!confirmed) {
  return;
}

  await fetch(`/api/applications/${id}`, { method: 'DELETE' });
  loadApplications();
}

function viewApplication(app) {


  const modal = document.getElementById(
    'edit-application-modal'
  );

  const modalContent = modal.querySelector(
    '.edit-modal-content'
  );

  modalContent.innerHTML = `
    <div class="modal-header">

      <h2>${escapeHtml(app.company)}</h2>

      <button
        type="button"
        id="close-view-modal"
        class="modal-close"
      >
        &times;
      </button>

    </div>

    <div class="application-detail-view">

      <p class="detail-role">
        ${escapeHtml(app.role)}
      </p>

      <div class="application-detail-grid">

        <div>
          <span>STATUS</span>
          <strong class="badge ${getSafeApplicationStatus(app.status)}">
  ${escapeHtml(getSafeApplicationStatus(app.status))}
</strong>
        </div>

        <div>
          <span>APPLIED DATE</span>
          <strong>
            ${app.dateApplied
              ? formatDate(app.dateApplied)
              : 'Not specified'}
          </strong>
        </div>

        <div>
          <span>DEADLINE</span>
          <strong>
            ${app.deadline
              ? formatDate(app.deadline)
              : 'No deadline'}
          </strong>
        </div>

      </div>

      <div class="application-detail-notes">

        <h3>Notes</h3>

        <p>
          ${app.notes
            ? escapeHtml(app.notes)
            : 'No notes added.'}
        </p>

      </div>

      <div class="edit-modal-actions">

        <button
          type="button"
          id="view-edit-btn"
          class="save-edit-btn"
        >
          Edit Application
        </button>

      </div>

    </div>
  `;

  modal.classList.remove('hidden');


  document.getElementById(
    'close-view-modal'
  ).addEventListener(
    'click',
    closeEditModal
  );


  document.getElementById(
    'view-edit-btn'
  ).addEventListener(
    'click',
    () => {

      closeEditModal();

      editApplication(app);

    }
  );
}

function editApplication(app) {

  const modal = document.getElementById(
    'edit-application-modal'
  );

  document.getElementById(
    'edit-application-id'
  ).value = app.id;

  document.getElementById(
    'edit-company'
  ).value = app.company || '';

  document.getElementById(
    'edit-role'
  ).value = app.role || '';

  document.getElementById(
    'edit-date-applied'
  ).value = app.dateApplied || '';

  document.getElementById(
    'edit-deadline'
  ).value = app.deadline || '';

  document.getElementById(
    'edit-status'
  ).value = app.status || 'applied';

  document.getElementById(
    'edit-notes'
  ).value = app.notes || '';

  modal.classList.remove('hidden');
}

// CLOSE EDIT MODEL

function closeEditModal() {

  const modal = document.getElementById(
    'edit-application-modal'
  );

  modal.classList.add('hidden');
}

async function updateApplication(id, updates) {

  try {


    const response = await fetch(
      `/api/applications/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },

        // /////// HERE CHANGES
        // ////// DATE UPDATE
        body: JSON.stringify(updates)
      }
    );

    if (!response.ok) {
      throw new Error('Could not update application');
    }

    await loadApplications();

    alert('Application updated successfully.');

  } catch (error) {

    console.error('Update application error:', error);

    alert('Could not update application.');
  }
}


function updateApplicationProgress(applications) {

  const total = applications.length;

  const progressPercentage =
    total === 0
      ? 0
      : Math.round(
          (
            applications.filter(
              app =>
                app.status === 'interview' ||
                app.status === 'offer'
            ).length / total
          ) * 100
        );

  const progressFill =
    document.getElementById('progress-fill');

  const progressPercentageElement =
    document.getElementById('progress-percentage');

  const progressText =
    document.getElementById('progress-text');


  progressFill.style.width =
    `${progressPercentage}%`;

  progressPercentageElement.textContent =
    `${progressPercentage}%`;


  if (total === 0) {

    progressText.textContent =
      'Start tracking applications to see your progress.';

  } else {

    progressText.textContent =
      `${progressPercentage}% of your applications have reached the interview or offer stage.`;
  }
}

// HERE IS THE UPCOMING DEALINE
function updateUpcomingDeadlines(applications) {

  const container =
    document.getElementById('deadline-list');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcoming = applications
    .filter(app => app.deadline)
    .filter(app => {
      const deadline = new Date(app.deadline);
      deadline.setHours(0, 0, 0, 0);

      return deadline >= today;
    })
    .sort((a, b) =>
      new Date(a.deadline) - new Date(b.deadline)
    )
    .slice(0, 5);

  if (upcoming.length === 0) {

    container.innerHTML = `
      <p class="empty-state">
        No upcoming deadlines.
      </p>
    `;

    return;
  }

  container.innerHTML = upcoming.map(app => {

    const deadline = new Date(app.deadline);

    const difference =
      deadline.getTime() - today.getTime();

    const daysLeft =
      Math.ceil(
        difference / (1000 * 60 * 60 * 24)
      );

    let urgencyClass = 'normal';
    let icon = '⏰';

    if (daysLeft <= 3) {
      urgencyClass = 'urgent';
      icon = '⚠️';
    }

    if (daysLeft === 0) {
      urgencyClass = 'overdue';
      icon = '🔴';
    }

    return `
      <div class="deadline-item">

        <div class="deadline-item-info">

          <strong>
            ${escapeHtml(app.company)}
          </strong>

          <span>
            ${escapeHtml(app.role)}
          </span>

        </div>

        <div class="deadline-item-date ${urgencyClass}">

          <strong>
            ${icon} ${formatDate(app.deadline)}
          </strong>

          <small>
            ${daysLeft === 0
              ? 'Due today'
              : `${daysLeft} days left`}
          </small>

        </div>

      </div>
    `;

  }).join('');
}

// SAVE BUTTON / FORM

document.getElementById(
  'edit-application-form'
).addEventListener('submit', async (event) => {

  event.preventDefault();

  const id = document.getElementById(
    'edit-application-id'
  ).value;

  const updates = {

    company: document.getElementById(
      'edit-company'
    ).value,

    role: document.getElementById(
      'edit-role'
    ).value,

    dateApplied: document.getElementById(
      'edit-date-applied'
    ).value,

    deadline: document.getElementById(
      'edit-deadline'
    ).value,

    status: document.getElementById(
      'edit-status'
    ).value,

    notes: document.getElementById(
      'edit-notes'
    ).value
  };

  await updateApplication(id, updates);

  closeEditModal();
});


// CLOSE / CANCEL BUTTONS

document.getElementById(
  'close-edit-modal'
).addEventListener('click', closeEditModal);

document.getElementById(
  'cancel-edit'
).addEventListener('click', closeEditModal);


// ---------------------------------------------------------------
// Small helper to avoid raw user text breaking the HTML layout
// ---------------------------------------------------------------
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
function getSafeApplicationStatus(value) {
  const allowed = ['applied', 'interview', 'offer', 'rejected'];
  const status = String(value || '').toLowerCase();

  return allowed.includes(status) ? status : 'unknown';
}

function escapeHtmlAttr(value) {
  return escapeHtml(value)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrlForAttribute(value, fallback = '#') {
  try {
    const parsed = new URL(String(value || ''), window.location.origin);

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return escapeHtmlAttr(fallback);
    }

    return escapeHtmlAttr(parsed.href);
  } catch (error) {
    return escapeHtmlAttr(fallback);
  }
}

// /////

function normalizeQualityValue(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function checkJobDataQuality(jobs = []) {
  const issues = [];
  const seenReferences = new Set();
  const seenJobKeys = new Set();

  const missingFields = [
    ["title", "Job title"],
    ["company", "Company"],
    ["location", "Location"],
    ["url", "Application URL"],
    ["startDate", "Start date"]
  ];

  // score add

  let totalRequiredFields = 0;
let validRequiredFields = 0;

  for (const job of jobs) {
    if (!job || typeof job !== "object") continue;

    const title = normalizeQualityValue(job.title);
    const company = normalizeQualityValue(job.company);
    const location = normalizeQualityValue(job.location);
    const startDate = normalizeQualityValue(job.startDate);
    const reference = normalizeQualityValue(
      job.referenceNumber || job.id
    );

    const missing = missingFields
      .filter(([field]) => !normalizeQualityValue(job[field]))
      .map(([, label]) => label);

    if (missing.length) {
      issues.push({
        type: "missing",
        job,
        message: `Missing: ${missing.join(", ")}`
      });
    }

    // score add
    totalRequiredFields += missingFields.length;
validRequiredFields += missingFields.length - missing.length;

if (job.startDate) {
  const dateText = String(job.startDate).trim();
  const match = dateText.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  let validDate = false;

  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    validDate =
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day;
  }

  if (!validDate) {
    issues.push({
      type: "invalid-date",
      job,
      message: `Invalid start date: ${dateText}`
    });
  }
}


    let duplicateKey = "";

    if (reference) {
      duplicateKey = `ref:${reference}`;
    } else if (title && company && location) {
      duplicateKey = `job:${company}|${title}|${location}|${startDate}`;
    }

    if (duplicateKey) {
      const seen = duplicateKey.startsWith("ref:")
        ? seenReferences
        : seenJobKeys;

      if (seen.has(duplicateKey)) {
        issues.push({
          type: "duplicate",
          job,
          message: "Possible duplicate listing"
        });
      } else {
        seen.add(duplicateKey);
      }
    }
  }

  return {
    checked: jobs.filter(job => job && typeof job === "object").length,
    missing: issues.filter(issue => issue.type === "missing").length,
    duplicates: issues.filter(issue => issue.type === "duplicate").length,
    invalidDates: issues.filter( issue => issue.type === "invalid-date").length,
    // score add
    score: totalRequiredFields === 0
  ? 100
  : Math.round((validRequiredFields / totalRequiredFields) * 100),
      issues: issues
  };

}


// /////////

function runJobQualityCheck() {
  const jobs = Array.isArray(allJobs) ? allJobs : [];
  const report = checkJobDataQuality(jobs);

  latestQualityReport = report;

  // New ADD

const checkedAt = new Date();

const qualitySnapshot = {
  checkedAt: checkedAt.toISOString(),
  checked: report.checked,
  missing: report.missing,
  duplicates: report.duplicates,
  invalidDates: report.invalidDates
};

try {
  localStorage.setItem(
    "jobQualityLatestSnapshot",
    JSON.stringify(qualitySnapshot)
  );
} catch (error) {
  console.warn("Could not save quality-check summary:", error);
}

const summaryEl = document.getElementById("quality-check-summary");

if (summaryEl) {
  summaryEl.textContent =
    `Last checked: ${checkedAt.toLocaleString()} | ` +
    `Jobs: ${report.checked} | ` +
    `Missing information: ${report.missing} | ` +
    `Duplicates: ${report.duplicates} | ` +
    `Invalid dates: ${report.invalidDates}`;
}

//  Score add
const scoreEl = document.getElementById("quality-score");

if (scoreEl) {
  scoreEl.textContent = `${report.score}%`;
}


  const checkedEl = document.getElementById("quality-jobs-checked");
  const missingEl = document.getElementById("quality-missing-count");
  const duplicatesEl = document.getElementById("quality-duplicate-count");
  const reportEl = document.getElementById("quality-report");
  const invalidDatesEl = document.getElementById(
  "quality-invalid-date-count"
);

if (invalidDatesEl) {
  invalidDatesEl.textContent = report.invalidDates;
}

  if (!checkedEl || !missingEl || !duplicatesEl || !reportEl) {
    console.warn("Job Data Quality elements were not found.");
    return;
  }

  checkedEl.textContent = report.checked;
  missingEl.textContent = report.missing;
  duplicatesEl.textContent = report.duplicates;

  const issues = Array.isArray(report.issues)
  ? report.issues
  : [];

if (issues.length === 0) {
  reportEl.textContent = "No data quality issues found.";
  return;
}

  const list = document.createElement("ul");

  for (const issue of issues)  {
    const item = document.createElement("li");
    const title = issue.job.title || "Untitled job";
    const company = issue.job.company || "Unknown company";


    // textContent prevents job data from being interpreted as HTML.
    item.textContent = `${title} — ${company}: ${issue.message}`;
    list.appendChild(item);
  }

  // reportEl.replaceChildren(list);
  renderQualityIssues();
}

// ////////// HANDLER FOR QUALITY JOB  /////////

document
  .getElementById("run-quality-check")
  ?.addEventListener("click", runJobQualityCheck);
document
  .getElementById("quality-issue-filter")
  ?.addEventListener("change", renderQualityIssues);
document
  .getElementById("export-quality-csv")
  ?.addEventListener("click", exportQualityReportCSV);


  // ///////////////////////// QUALITY ISSUE /////////

function renderQualityIssues() {
  const reportEl = document.getElementById("quality-report");
  const filterEl = document.getElementById("quality-issue-filter");

  if (!reportEl || !filterEl || !latestQualityReport) return;

  const selectedType = filterEl.value;

  const issues = latestQualityReport.issues.filter(issue =>
    selectedType === "all" || issue.type === selectedType
  );

  if (issues.length === 0) {
    reportEl.textContent = "No issues found for this filter.";
    return;
  }

  const list = document.createElement("ul");

  for (const issue of issues) {
    const item = document.createElement("li");
    const title = issue.job.title || "Untitled job";
    const company = issue.job.company || "Unknown company";

    const description = document.createElement("span");
    description.textContent =
      `${title} — ${company}: ${issue.message} `;

    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.textContent = "View Job";

    viewButton.addEventListener("click", () => {
      const jobId = issue.job.referenceNumber || issue.job.id;

      if (!jobId) {
        alert("This job has no reference ID to open.");
        return;
      }

      // Use your existing job-details function.
      if (typeof showJobDetails === "function") {
        showJobDetails(jobId);
      } else {
        alert("The existing job-details function could not be found.");
      }
    });

    item.append(description, viewButton);
    list.appendChild(item);
  }

  reportEl.replaceChildren(list);
}


// /////////////// DOWNLOAD THE QUALITY REPORT ////

function exportQualityReportCSV() {
  if (!latestQualityReport) {
    alert("Run the quality check first.");
    return;
  }

  const rows = [
    ["Issue Type", "Job Title", "Company", "Location",
     "Reference Number", "Start Date", "Application URL", "Issue"]
  ];

  for (const issue of latestQualityReport.issues) {
    const job = issue.job || {};

    rows.push([
      issue.type,
      job.title || "",
      job.company || "",
      job.location || "",
      job.referenceNumber || job.id || "",
      job.startDate || "",
      job.url || "",
      issue.message || ""
    ]);
  }

  // Escape CSV values, including commas, quotes and line breaks.
  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `job-quality-report-${new Date()
    .toISOString().slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


  //// END OF CODE TO CHECK JOB DATA /////////////

  // ///// PUT IT ON TOP BUT HERE ...

function restoreQualityCheckSummary() {
  const summaryEl = document.getElementById("quality-check-summary");
  if (!summaryEl) return;

  try {
    const raw = localStorage.getItem("jobQualityLatestSnapshot");
    if (!raw) return;

    const snapshot = JSON.parse(raw);

    if (
      !snapshot ||
      typeof snapshot.checkedAt !== "string" ||
      !Number.isFinite(snapshot.checked)
    ) {
      return;
    }

    const checkedAt = new Date(snapshot.checkedAt);

    if (Number.isNaN(checkedAt.getTime())) return;

    summaryEl.textContent =
      `Last checked: ${checkedAt.toLocaleString()} | ` +
      `Jobs: ${snapshot.checked} | ` +
      `Missing information: ${Number(snapshot.missing) || 0} | ` +
      `Duplicates: ${Number(snapshot.duplicates) || 0} | ` +
      `Invalid dates: ${Number(snapshot.invalidDates) || 0}`;
  } catch (error) {
    console.warn("Could not restore quality-check summary:", error);
  }
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    restoreQualityCheckSummary,
    { once: true }
  );
} else {
  restoreQualityCheckSummary();
}


// Initial load when the page opens
loadApplications();
loadRecentSearches();
restoreJobSearchFromUrl();

loadSeenJobs().then(() => {
  loadJobs();
});

loadSavedJobs();
loadComparisonJobs();
loadRecentlyViewed();
loadJobAlerts();

// About this Ausbildung //

function formatJobDescription(text) {
  if (!text) {
    return `
      <p class="description-empty">
        No description available.
      </p>
    `;
  }

  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim());

  let html = '';
  let currentSection = null;
  let listItems = [];

  function closeList() {
    if (listItems.length === 0) return;

    html += `
      <ul class="description-list">
        ${listItems
          .map(item => `
            <li>${formatInlineText(item)}</li>
          `)
          .join('')}
      </ul>
    `;

    listItems = [];
  }

  function closeSection() {
    closeList();

    if (currentSection) {
      html += `
        </div>
      `;

      currentSection = null;
    }
  }

  function formatInlineText(value) {
    const escaped = escapeHtml(value);

    return escaped.replace(
      /\*\*(.*?)\*\*/g,
      '<strong>$1</strong>'
    );
  }

  function isBAHeading(line) {
    return /^(Das bringst du mit|Deine Vorteile bei uns)\s*:?\s*$/i.test(line);
  }

  for (const line of lines) {

    // Empty line
    if (!line) {
      closeList();
      continue;
    }

    // Markdown-style heading: **Heading**
    const headingMatch = line.match(/^\*\*(.*?)\*\*$/);

    // BA-style heading
    const baHeading = isBAHeading(line);

    if (headingMatch || baHeading) {

      closeSection();

      currentSection = headingMatch
        ? headingMatch[1]
        : line.replace(/:\s*$/, '');

      html += `
        <div class="description-section">

          <div class="description-section-title">
            <span class="description-icon">▸</span>

            <h4>
              ${escapeHtml(currentSection)}
            </h4>

          </div>
      `;

      continue;
    }

    // Bullet point
    if (/^[-•]\s+/.test(line)) {

      const item = line
        .replace(/^[-•]\s+/, '')
        .trim();

      listItems.push(item);

      continue;
    }

    // Normal paragraph
    closeList();

    if (!currentSection) {
      html += `
        <div class="description-section">
      `;

      currentSection = '__intro__';
    }

    html += `
      <p>
        ${formatInlineText(line)}
      </p>
    `;
  }

  closeSection();

  return html;
}


async function showJobDetails(referenceNumber) {


  console.log('showJobDetails started:', referenceNumber);

  jobModal.classList.remove('hidden');

  jobDetailContent.innerHTML = `
    <div class="loading-details">
      <p>Loading Ausbildung details...</p>
    </div>
  `;


//   try {
//     const response = await fetch(
//       `/api/jobs/${encodeURIComponent(referenceNumber)}`
//     );

//     // if (!response.ok) {
//     //   throw new Error('Could not load job details');
//     // }

//     // const job = await response.json();
//     const responseText = await response.text();

// if (!response.ok) {
//   throw new Error(
//     `HTTP ${response.status}: ${responseText}`
//   );
// }

// let job;

// try {
//   job = JSON.parse(responseText);
// } catch (error) {
//   throw new Error('Server returned invalid JSON');
// }
try {
  let job;

  if (String(referenceNumber).startsWith('ausbildung-')) {

    // Get the existing Ausbildung record from loaded search results.
    job = allJobs.find(item =>
      String(item.id) === String(referenceNumber)
    );

    if (!job) {
      throw new Error(
        'Ausbildung job not found in current results. Please reload the search.'
      );
    }

    console.log('Ausbildung details loaded from allJobs:', job);

  } else {

    // Keep the existing BA details API request unchanged.
    const response = await fetch(
      `/api/jobs/${encodeURIComponent(referenceNumber)}`
    );

    const responseText = await response.text();

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status}: ${responseText}`
      );
    }

    try {
      job = JSON.parse(responseText);
    } catch {
      throw new Error('Server returned invalid JSON');
    }
  }


const isAusbildung =
  String(referenceNumber).startsWith('ausbildung-') ||
  String(job.id || '').startsWith('ausbildung-') ||
  String(job.sourceType || '').toUpperCase() === 'AUSBILDUNG';

const location =
  job.stellenlokationen?.[0]?.adresse?.ort ||
  job.location ||
  job.adresse?.ortStrasse?.name ||
  'Not specified';

const region =
  job.stellenlokationen?.[0]?.adresse?.region ||
  job.region ||
  '';

const rawStartDate =
  job.eintrittszeitraum?.von ||
  job.startDate ||
  job.beginn ||
  '';

const startDate = rawStartDate
  ? (() => {
      const date = new Date(rawStartDate);
      return Number.isNaN(date.getTime())
        ? 'Not specified'
        : date.toLocaleDateString('en-GB');
    })()
  : 'Not specified';

const description =
  job.stellenangebotsBeschreibung ||
  job.description ||
  job.beschreibung ||
  'No description available.';

const title =
  job.stellenangebotsTitel ||
  job.title ||
  job.angebot?.titel ||
  'Ausbildung';

const company =
  job.firma ||
  job.company ||
  job.angebot?.bildungsanbieter?.name ||
  'Company not specified';

const ausbildungsart =
  job.ausbildungsart ||
  job.type ||
  'Ausbildung';

const salary =
  job.verguetungsangabe &&
  job.verguetungsangabe !== 'KEINE_ANGABEN'
    ? job.verguetungsangabe
    : (job.salary || '');

const education =
  job.geforderterBildungsabschluss &&
  job.geforderterBildungsabschluss !== 'NICHT_RELEVANT'
    ? job.geforderterBildungsabschluss
    : (job.education || 'Not specified');

const applyUrl = job.applyUrl || job.externeURL ||
  job.externeUrl || job.url || '';

const originalUrl = job.externeURL ||
  job.externeUrl || job.url || job.applyUrl || '';


      // job.stellenlokationen?.[0]?.adresse?.ort || 'Not specified';


    //   ? job.verguetungsangabe

    //    ? job.geforderterBildungsabschluss


saveRecentlyViewedJob({
  id: job.id || (
    isAusbildung
      ? `ausbildung-${job.referenceNumber || job.id || ''}`
      : `ba-${job.referenznummer || job.referenceNumber || ''}`
  ),
  referenceNumber:
    job.referenznummer || job.referenceNumber || '',
  title,
  company,
  location: `${location}${region ? `, ${region}` : ''}`,
  startDate,
  source: job.source ||
    (isAusbildung
      ? 'BA Ausbildungssuche'
      : 'Bundesagentur für Arbeit')
});


    jobDetailContent.innerHTML = `

      <div class="detail-header">

        <span class="detail-badge">
          Ausbildung
        </span>

        <h2>
          ${escapeHtml(title)}
        </h2>

        <p class="detail-company">
          🏢 ${escapeHtml(company)}
        </p>

      </div>


      <div class="detail-info-grid">

      <div class="detail-info-card">
       <span class="detail-label">SOURCE</span>
         <strong>Bundesagentur für Arbeit</strong>
        </div>

         ${
         salary
          ? `
        <div class="detail-info-card">
        <span class="detail-label">💶 Compensation</span>
        <strong>
          ${escapeHtml(salary)}
        </strong>
      </div>
      `
        : ''
     }





        <div class="detail-info-card">
          <span class="detail-label">📍 Location</span>
          <strong>
            ${escapeHtml(location)}
          </strong>

          ${
            region
              ? `<small>${escapeHtml(region)}</small>`
              : ''
          }
        </div>


        <div class="detail-info-card">
          <span class="detail-label">🎓 Type</span>
          <strong>
            ${escapeHtml(ausbildungsart)}
          </strong>
        </div>

        <div class="detail-info-card">
       <span class="detail-label">💼 IT Field</span>
        <strong>
         ${escapeHtml(job.hauptberuf || 'Not specified')}
       </strong>
       </div>

       <div class="detail-info-card">
        <span class="detail-label">🎓 Education</span>
      <strong>
     ${escapeHtml(education)}
     </strong>
      </div>


        <div class="detail-info-card">
          <span class="detail-label">📅 Start Date</span>
          <strong>
            ${escapeHtml(startDate)}
          </strong>
        </div>




         <div class="detail-item">
           <span class="detail-label">Published</span>
         <strong>
         ${escapeHtml(job.datumErsteVeroeffentlichung || 'Not specified')}
          </strong>
         </div>

       <div class="detail-item ba-reference-item">
  <span class="detail-label">BA Reference</span>

  <div class="reference-value">
    <strong>${escapeHtml(job.referenznummer || 'Not specified')}</strong>

    <button
      type="button"
      class="copy-reference-btn"
      data-reference="${escapeHtmlAttr(job.referenznummer || '')}"
      title="Copy BA Reference"
      aria-label="Copy BA Reference"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="8" y="8" width="11" height="11" rx="2"></rect>
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path>
      </svg>
    </button>
  </div>
</div>



         </div>


      <div class="detail-section">

        <div class="section-heading">
       <span class="section-icon">📋</span>
      <div>
      <h3>About this Ausbildung</h3>
      <p>Everything you need to know about this opportunity</p>
      </div>
     </div>


      <div class="job-description">
      ${formatJobDescription(description)}
     </div>


     </div>


      <div class="detail-actions">


      <a
        href="${safeUrlForAttribute(job.url, 'https://www.arbeitsagentur.de/jobsuche')}"
         target="_blank"
        rel="noopener noreferrer"
        class="official-apply-btn"
        >
         Apply on Official Website ↗
         </a>

          <a
        class="open-original-btn"
         href="${safeUrlForAttribute(originalUrl)}"
        target="_blank"
         rel="noopener noreferrer"
      >
          <span>Open Original Listing</span>
        <span class="external-icon">🔗</span>

      </a>

      <button
          id="print-job-details-btn"
            class="secondary-btn"
            type="button"
        >
           🖨 Print Details
         </button>




        </div>



    `;


  // =========================================
  // JOB DETAIL BUTTONS
  // =========================================
    // Print Job Details
const printJobDetailsBtn =
  document.getElementById('print-job-details-btn');

if (printJobDetailsBtn) {
  printJobDetailsBtn.addEventListener('click', () => {
    window.print();
  });
}



} catch (error) {

  console.error('JOB DETAILS ERROR:', {
    referenceNumber,
    message: error.message,
    error: error
  });

  jobDetailContent.innerHTML = `
    <div class="error-message">
      <h3>Unable to load details</h3>
      <p>
        ${escapeHtml(error.message)}
      </p>
    </div>
  `;
}
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('.details-btn');

  if (!button) return;

  const referenceNumber = button.dataset.reference;

  try {

    const result = await showJobDetails(referenceNumber);

    console.log('Function result:', result);

  } catch (error) {
    alert('ERROR: ' + error.message);
    console.error(error);
  }
});


closeModal.addEventListener('click', () => {
  jobModal.classList.add('hidden');
});

jobModal.addEventListener('click', (event) => {

  if (event.target === jobModal) {
    jobModal.classList.add('hidden');
  }

});


// Here is the REndorApplication //

const statusFilter =
  document.getElementById('application-status-filter');

const applicationSort =
  document.getElementById('application-sort');

statusFilter.addEventListener('change', async (event) => {

  currentApplicationStatus = event.target.value;

  const response = await fetch('/api/applications');
  const applications = await response.json();

  renderApplications(applications);
});


applicationSort.addEventListener('change', async (event) => {

  currentApplicationSort = event.target.value;

  const response = await fetch('/api/applications');
  const applications = await response.json();

  renderApplications(applications);
});


// /////////// COPY REFERENCE NUMBER/////////////
// ///////////////////////////////////////////////
document.addEventListener('click', async (e) => {
  const button = e.target.closest('.copy-reference-btn');

  if (!button) return;

  const reference = button.dataset.reference;

  if (!reference) return;

  try {
    await navigator.clipboard.writeText(reference);

    // Save original copy icon
    const originalIcon = button.innerHTML;

    // Show check icon
    button.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12l4 4L19 6"></path>
      </svg>
    `;

    button.classList.add('copied');
    button.title = 'Copied to clipboard';

    // Restore copy icon
    setTimeout(() => {
      button.innerHTML = originalIcon;
      button.classList.remove('copied');
      button.title = 'Copy BA Reference';
    }, 1000);

  } catch (error) {
    console.error('Failed to copy BA reference:', error);
  }
});


document.addEventListener("DOMContentLoaded", () => {
  const toggleBtn = document.getElementById("toggle-quality-btn");
  const closeBtn = document.getElementById("close-quality-btn");
  const overlay = document.getElementById("data-quality-overlay");

  // Open Modal
  toggleBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    overlay.classList.remove("hidden");
  });

  // Close Modal via 'X' Button
  closeBtn.addEventListener("click", () => {
    overlay.classList.add("hidden");
  });

  // Close Modal when clicking on the backdrop outer area
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      overlay.classList.add("hidden");
    }
  });

  // Close Modal on ESC key press
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.classList.contains("hidden")) {
      overlay.classList.add("hidden");
    }
  });
});



// /////////////////////////////////
// ////////////////////////////// TOGGLE /////////////

(function () {
  const btn = document.getElementById('sb-toggle');
  if (!btn) return;

  const body = document.body;
  const storageKey = 'sbCollapsed';

  // Restore previous state
  try {
    body.classList.toggle(
      'sb-collapsed',
      localStorage.getItem(storageKey) === '1'
    );
  } catch (e) {}

  function updateButton() {
    const collapsed = body.classList.contains('sb-collapsed');

    btn.setAttribute('aria-expanded', String(!collapsed));

    btn.setAttribute(
      'aria-label',
      collapsed ? 'Open sidebar' : 'Collapse sidebar'
    );
  }

  updateButton();

  btn.addEventListener('click', function () {
    const collapsed = body.classList.toggle('sb-collapsed');

    updateButton();

    try {
      localStorage.setItem(
        storageKey,
        collapsed ? '1' : '0'
      );
    } catch (e) {}
  });
})();



// //////////////  DARK TOGGLE   /////////
/* theme-toggle.js – makes the sun/moon button (#theme-toggle) switch Light <-> Dark.
   Remembers the choice in localStorage ("appTheme"), shared with settings.html.
   Load it at the bottom of index.html, after app.js. */
(function () {
  'use strict';
  var KEY = 'appTheme';
  var btn = document.getElementById('theme-toggle');

  function saved() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'dark' || v === 'light') return v;
    } catch (e) {}
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }

  apply(saved());

  if (btn) {
    btn.addEventListener('click', function () {
      var next = document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(saved()); });
})();


// ////////////  NEW APPLICATION FORM//////////

// ///////////// C++ feature ////////////
