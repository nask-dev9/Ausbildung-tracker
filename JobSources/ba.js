/**
 * Bundesagentur für Arbeit Job Source
 * ------------------------------------
 * Responsible for preparing BA Ausbildung jobs
 * for our application.
 */

const https = require('https');



const BA_BASE_URL =
  'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service';

const BA_API_KEY = 'jobboerse-jobsuche';

function requestBA(path, params = {}) {
  return new Promise((resolve, reject) => {

    const query = new URLSearchParams(params).toString();
    const requestUrl = `${BA_BASE_URL}${path}?${query}`;

    const request = https.get(
      requestUrl,
      {
        headers: {
          'X-API-Key': BA_API_KEY,
          'Accept': 'application/json',
          'User-Agent': 'AusbildungTracker/1.0'
        }
      },
      (res) => {

        let body = '';

        res.on('data', (chunk) => {
          body += chunk;
        });

        res.on('end', () => {

          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(
              new Error(
                `BA API returned HTTP ${res.statusCode}: ${body}`
              )
            );
          }

          try {
            const data = JSON.parse(body);
            resolve(data);
          } catch (error) {
            reject(
              new Error('BA API returned invalid JSON')
            );
          }
        });
      }
    );

    request.on('error', reject);
//  Here you can changes
//     request.on('error', (error) => {
//   console.error('BA API CONNECTION ERROR:', error.message);
//   reject(error);
// });
  });
}

async function searchBAJobs(options = {}) {

const params = {
  was: options.keyword || 'Fachinformatiker',
  angebotsart: '4',
  page: String(options.page || 1),
  size: String(options.size || 20)
  // size: String(Math.min(options.size || 20, 100))

};


if (options.location) {
  params.wo = options.location;
}

const data = await requestBA('/pc/v6/jobs', params);




  console.log('BA RESPONSE KEYS:', Object.keys(data));



let jobs = data.ergebnisliste || [];

if (options.year) {
  jobs = jobs.filter((job) => {
    const startDate = job.eintrittszeitraum?.von || '';
    return startDate.startsWith(String(options.year));
  });
}




console.log('FIRST BA JOB:', JSON.stringify(jobs[0], null, 2));



console.log('BA JOBS TYPE:', typeof jobs);

console.log(
  'BA JOBS COUNT:',
  Array.isArray(jobs) ? jobs.length : 'NOT AN ARRAY'
);

return jobs.map((job, index) => {
  try {
    return normalizeBAJob(job);
  } catch (error) {
    console.error('NORMALIZE ERROR AT JOB:', index);
    console.error('JOB DATA:', job);
    console.error('ERROR:', error);
    throw error;
  }
});}


function normalizeBAJob(job) {

  const location = job.stellenlokationen?.[0]?.adresse;

  const normalizeBALocation = location
  ? `${location.ort || ''}${location.region ? `, ${location.region}` : ''}`
  : 'Unknown';

  return {
    id: `ba-${job.referenznummer}`,

    title: job.stellenangebotsTitel || 'Ausbildung',

    company: job.firma || 'Unknown',

   location: normalizeBALocation,
    field: job.hauptberuf || job.alleBerufe?.join(', ') || '',

    startDate: job.eintrittszeitraum?.von || '',

    publishedDate: job.datumErsteVeroeffentlichung || '',

    source: 'Bundesagentur für Arbeit',

    sourceLabel: 'Bundesagentur für Arbeit',

    sourceType: 'BA',

    referenceNumber: job.referenznummer || '',

    // url: job.externeURL || ''
    url: job.externeURL || job.externeUrl || ''
  };
}



  async function getBAJobDetails(referenceNumber) {
  const encodedReference = Buffer
    .from(referenceNumber)
    .toString('base64');

  return requestBA(
    `/pc/v4/jobdetails/${encodeURIComponent(encodedReference)}`
  );
}

// ///////// GET HEALTH SOURCE ///////
async function getSourceHealth() {
  const checkedAt = new Date().toISOString();

  try {
    const jobs = await searchBAJobs({
      keyword: 'Fachinformatiker',
      page: 1,
      size: 5
    });



    return {
      source: 'Bundesagentur für Arbeit',
      status: jobs.length > 0 ? 'online' : 'no-results',
      jobsRetrieved: jobs.length,
      checkedAt,
      error: null
    };
  } catch (error) {
    return {
      source: 'Bundesagentur für Arbeit',
      status: 'error',
      jobsRetrieved: 0,
      checkedAt,
      error: error.message
    };
  }
}

//  SMALL CHANGES
module.exports = {
  searchBAJobs,
  getBAJobDetails,
  getSourceHealth
};

function normalizeBALocation(arbeitsort) {
  if (!arbeitsort) {
    return {
      city: '',
      region: '',
      country: 'Germany'
    };
  }

  return {
    city: arbeitsort.ort || '',
    region: arbeitsort.region || '',
    country: 'Germany'
  };
}

function formatBALocation(arbeitsort) {
  if (!arbeitsort) {
    return 'Location not specified';
  }

  const city = arbeitsort.ort || '';
  const region = formatBARegion(arbeitsort.region);

  return [city, region]
    .filter(Boolean)
    .join(', ') || 'Location not specified';
}
function formatBARegion(region) {
  if (!region) return '';

  return region
    .toLowerCase()
    .split('_')
    .map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(' ');
}

//
