

// async function searchAusbildungJobs(options = {}) {
//   return [];
// }

// async function getAusbildungJobDetails(referenceNumber) {
//   return null;
// }

// module.exports = {
//   searchAusbildungJobs,
//   getAusbildungJobDetails
// };

// const https = require('https');

// const API_BASE =
//   'https://rest.arbeitsagentur.de/infosysbub/absuche/pc/v1/ausbildungsangebot';

// const API_KEY = 'infosysbub-absuche';


// function requestAusbildung(params = {}, detailId = null) {
//   return new Promise((resolve, reject) => {
//     const url = detailId
//       ? `${API_BASE}/${encodeURIComponent(detailId)}`
//       : `${API_BASE}?${new URLSearchParams(params).toString()}`;

//     const request = https.get(url, {
//       // headers: {
//       //   'X-API-Key': API_KEY,
//       //   // 'Accept': 'application/hal+json',
//       //   'Accept': 'application/json',
//       //   'User-Agent': 'Mozilla/5.0',
//       //   'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8'
//       // }
//       headers: {
//          'X-API-Key': 'infosysbub-absuche',
//          'Accept': 'application/hal+json',
//          'User-Agent': 'Mozilla/5.0',
//          'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8'
// }
//     }, response => {
//       let body = '';

//       response.on('data', chunk => {
//         body += chunk;
//       });

//       response.on('end', () => {
//         if (response.statusCode < 200 ||
//             response.statusCode >= 300) {
//           return reject(new Error(
//             `Ausbildung API HTTP ${response.statusCode}: ${body.slice(0, 300)}`
//           ));
//         }

//         try {
//           resolve(JSON.parse(body));
//         } catch {
//           reject(new Error('Ausbildung API returned invalid JSON'));
//         }
//       });
//     });

//     request.setTimeout(20000, () => {
//       request.destroy(new Error('Ausbildung API request timed out'));
//     });

//     request.on('error', reject);
//   });
// }


//   async function searchAusbildungJobs(options = {}) {
//   // const params = {
//   //   sty: '0',
//   //   ids: '2927',
//   //   page: String(Math.max(0, Number(options.page || 1) - 1)),
//   //   size: String(Math.min(Number(options.size || 20), 100))
//   // };

//   // const keyword = (options.keyword || '').trim();
//   // if (keyword) params.was = keyword;

//   // const location = (options.location || '').trim();
//   // if (location) params.wo = location;

// const params = {
//   sty: '0',
//   ids: '2927',
//   page: String(Math.max(0, Number(options.page || 1) - 1)),
//   size: String(Math.min(Number(options.size || 20), 100))
// };


//   const data = await requestAusbildung(params);
//   const records = data._embedded?.termine || [];

//   // ///////////
//   const today = new Date();
// today.setHours(0, 0, 0, 0);

// const filteredRecords = records.filter(item => {
//   if (!item.beginn) return true;

//   const startDate = new Date(Number(item.beginn));
//   return startDate >= today;
// });
// ////
//        return filteredRecords.map(item => {
//     const provider = item.angebot?.bildungsanbieter;

//     const startDate = item.beginn
//       ? new Date(Number(item.beginn)).toISOString().slice(0, 10)
//       : '';

//     const reference = String(item.id || '');

//     return {
//       id: `ausbildung-${reference}`,
//       title: item.angebot?.titel || 'Ausbildung',
//       company: provider?.name || 'Unknown',
//       location: item.adresse?.ortStrasse?.name || 'Unknown',
//       field: item.angebot?.titel || '',
//       startDate,
//       publishedDate: '',
//       source: 'BA Ausbildungssuche',
//       sourceLabel: 'BA Ausbildungssuche',
//       sourceType: 'AUSBILDUNG',
//       referenceNumber: reference,
//       // url: item.link || item.angebot?.link || provider?.link || ''

//      url: item.link || item.angebot?.link || provider?.link || '',
//      applyUrl: item.link || item.angebot?.link || ''

//     };
//   });
// }

// // async function getAusbildungJobDetails(referenceNumber) {
// //   // The listing response does not establish a verified detail endpoint yet.
// //   // Return null until we test the documented detail route.
// //   return null;
// // }


// // async function getAusbildungJobDetails(referenceNumber) {
// //   const id = String(referenceNumber || '').trim();

// //   if (!/^\d+$/.test(id)) {
// //     return null;
// //   }

// //   const details = await requestAusbildungDetails(id);

// //   return details;
// // }


// // async function getAusbildungJobDetails(referenceNumber) {
// //   const id = String(referenceNumber || '').trim();

// //   if (!/^\d+$/.test(id)) {
// //     return null;
// //   }

// //   try {
// //     const details = await requestAusbildung({}, id);
// //     console.log('AUSBILDUNG DETAIL RESPONSE:', JSON.stringify(details, null, 2));
// //     return details;
// //   } catch (error) {
// //     console.error('Ausbildung details error:', error.message);
// //     throw error;
// //   }
// // }


// async function getAusbildungJobDetails(referenceNumber) {
//   const id = String(referenceNumber || '').trim();

//   if (!/^\d+$/.test(id)) {
//     return null;
//   }

//   const item = await requestAusbildung({}, id);
//   const provider = item.angebot?.bildungsanbieter;
//   const address = provider?.adresse || {};

//   const cleanUrl = value => {
//     if (!value) return '';

//     const match = String(value).match(
//       /https?:\/\/[^\s)\]]+/
//     );

//     return match ? match[0] : '';
//   };

//   return {
//     id: `ausbildung-${id}`,
//     title: item.angebot?.titel || 'Ausbildung',
//     company: provider?.name || 'Unknown',
//     location: address.ortStrasse?.name || 'Unknown',
//     description: item.angebot?.inhalt || '',
//     duration: item.dauer?.bezeichnung || '',
//     phone: [
//       provider?.telefonVorwahl,
//       provider?.telefonDurchwahl
//     ].filter(Boolean).join(' '),
//     email: provider?.email || '',
//     startDate: item.beginn
//       ? new Date(Number(item.beginn)).toISOString().slice(0, 10)
//       : '',
//     url: cleanUrl(item.angebot?.link) ||
//       cleanUrl(provider?.homepage) ||
//       ''
//   };
// }



// module.exports = {
//   searchAusbildungJobs,
//   getAusbildungJobDetails
// };


const https = require('https');

const API_BASE =
  'https://rest.arbeitsagentur.de/infosysbub/absuche/pc/v1/ausbildungsangebot';

const API_KEY = 'infosysbub-absuche';

function cleanUrl(value) {
  if (!value) return '';

  // Some API links may be objects instead of strings.
  const candidate =
    typeof value === 'string'
      ? value
      : value.href || value.url || '';

  try {
    const parsed = new URL(candidate);

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return '';
    }

    return parsed.href;
  } catch {
    return '';
  }
}

function requestAusbildung(params = {}, detailId = null) {
  return new Promise((resolve, reject) => {
    const url = detailId
      ? `${API_BASE}/${encodeURIComponent(detailId)}`
      : `${API_BASE}?${new URLSearchParams(params).toString()}`;

    const request = https.get(
      url,
      {
        headers: {
          'X-API-Key': API_KEY,
          Accept: 'application/hal+json',
          'User-Agent': 'Mozilla/5.0',
          'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8'
        }
      },
      response => {
        let body = '';

        response.setEncoding('utf8');

        response.on('data', chunk => {
          body += chunk;
        });

        response.on('end', () => {
          if (
            response.statusCode < 200 ||
            response.statusCode >= 300
          ) {
            return reject(
              new Error(
                `Ausbildung API HTTP ${response.statusCode}: ` +
                body.slice(0, 300)
              )
            );
          }

          try {
            resolve(JSON.parse(body));
          } catch {
            reject(
              new Error('Ausbildung API returned invalid JSON')
            );
          }
        });
      }
    );

    request.setTimeout(20000, () => {
      request.destroy(
        new Error('Ausbildung API request timed out')
      );
    });

    request.on('error', reject);
  });
}

function getProvider(item) {
  return item?.angebot?.bildungsanbieter || {};
}

function getTitle(item) {
  return item?.angebot?.titel || 'Ausbildung';
}

function getCompany(item) {
  return getProvider(item).name || 'Unknown';
}

function getLocation(item) {
  return (
    item?.adresse?.ortStrasse?.name ||
    item?.angebot?.bildungsanbieter?.adresse?.ortStrasse?.name ||
    'Unknown'
  );
}

function getStartDate(item) {
  if (!item?.beginn) return '';

  const date = new Date(Number(item.beginn));

  if (Number.isNaN(date.getTime())) return '';

  return date.toISOString().slice(0, 10);
}

function getLinks(item) {
  const provider = getProvider(item);

  const applyUrl =
    cleanUrl(item?.link) ||
    cleanUrl(item?.angebot?.link);

  const url =
    applyUrl ||
    cleanUrl(provider?.homepage) ||
    cleanUrl(provider?.link);

  return { url, applyUrl };
}

async function searchAusbildungJobs(options = {}) {
  const page = Math.max(1, Number(options.page) || 1);
  const size = Math.min(
    100,
    Math.max(1, Number(options.size) || 20)
  );

  const params = {
    sty: '0',
    ids: '2927',
    page: String(page - 1),
    size: String(size)
  };

  const data = await requestAusbildung(params);
  const records = data?._embedded?.termine || [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const keyword = String(options.keyword || '')
    .trim()
    .toLowerCase();

  const locationFilter = String(options.location || '')
    .trim()
    .toLowerCase();

  const fieldFilter = String(options.field || '')
    .trim()
    .toLowerCase();

  return records
    .filter(item => {
      // Exclude known past start dates.
      // Keep records with no start date, as before.
      if (item.beginn) {
        const startDate = new Date(Number(item.beginn));

        if (
          Number.isNaN(startDate.getTime()) ||
          startDate < today
        ) {
          return false;
        }
      }

      // const title = getTitle(item).toLowerCase();
      // ADD NEW CODE FOR FILTERING

const title = getTitle(item).toLowerCase();

const itKeywords = [
  'fachinformatiker',
  'informatiker',
  'informationstechnologie',
  'informationstechnik',
  'it-system',
  'systemintegration',
  'anwendungsentwicklung',
  'daten- und prozessanalyse',
  'digitalisierungsmanagement',
  'elektroniker für informations- und systemtechnik'
];

if (!itKeywords.some(keyword => title.includes(keyword))) {
  return false;
}

      const company = getCompany(item).toLowerCase();
      const location = getLocation(item).toLowerCase();

      if (
        keyword &&
        !`${title} ${company} ${location}`.includes(keyword)
      ) {
        return false;
      }

      if (
        locationFilter &&
        !location.includes(locationFilter)
      ) {
        return false;
      }

      if (
        fieldFilter &&
        !title.includes(fieldFilter)
      ) {
        return false;
      }

      return true;
    })
    .map(item => {
      const reference = String(item.id || '');
      const provider = getProvider(item);
      const startDate = getStartDate(item);
      const { url, applyUrl } = getLinks(item);
      const location = getLocation(item);
      const title = getTitle(item);
      const company = getCompany(item);

      return {
        id: `ausbildung-${reference}`,
        title,
        company,
        location,
        field: title,
        startDate,
        publishedDate: '',
        source: 'BA Ausbildungssuche',
        sourceLabel: 'BA Ausbildungssuche',
        sourceType: 'AUSBILDUNG',
        referenceNumber: reference,
        url,
        applyUrl,

        // Keep recently viewed and existing UI fields compatible.
        description: item?.angebot?.inhalt || '',
        education: '',
        salary: '',

        // BA-compatible aliases for the existing details modal.
        stellenangebotsTitel: title,
        firma: company,
        stellenangebotsBeschreibung:
          item?.angebot?.inhalt || '',
        referenznummer: reference,
        eintrittszeitraum: {
          von: startDate
        },
        ausbildungsart: 'Ausbildung',
        hauptberuf: title,
        datumErsteVeroeffentlichung: '',
        externeURL: url,
        verguetungsangabe: '',
        geforderterBildungsabschluss: '',
        stellenlokationen: [
          {
            adresse: {
              ort: location,
              region: ''
            }
          }
        ],
        providerName: provider.name || ''
      };
    });
}

async function getAusbildungJobDetails(referenceNumber) {
  const id = String(referenceNumber || '').trim();

  if (!/^\d+$/.test(id)) {
    return null;
  }

  // NOTE: This detail endpoint must be verified against the live API.
  const item = await requestAusbildung({}, id);

  if (!item || !item.id) {
    return null;
  }

  const provider = getProvider(item);
  const title = getTitle(item);
  const company = getCompany(item);
  const location = getLocation(item);
  const startDate = getStartDate(item);
  const { url, applyUrl } = getLinks(item);
  const description = item?.angebot?.inhalt || '';

  return {
    id: `ausbildung-${id}`,
    title,
    company,
    location,
    field: title,
    startDate,
    publishedDate: '',
    source: 'BA Ausbildungssuche',
    sourceLabel: 'BA Ausbildungssuche',
    sourceType: 'AUSBILDUNG',
    referenceNumber: id,
    url,
    applyUrl,
    description,
    duration: item?.dauer?.bezeichnung || '',
    phone: [
      provider.telefonVorwahl,
      provider.telefonDurchwahl
    ].filter(Boolean).join(' '),
    email: provider.email || '',

    // BA-compatible aliases for the current modal.
    stellenangebotsTitel: title,
    firma: company,
    stellenangebotsBeschreibung: description,
    referenznummer: id,
    eintrittszeitraum: { von: startDate },
    ausbildungsart: 'Ausbildung',
    hauptberuf: title,
    datumErsteVeroeffentlichung: '',
    externeURL: url,
    verguetungsangabe: '',
    geforderterBildungsabschluss: '',
    stellenlokationen: [
      {
        adresse: {
          ort: location,
          region: ''
        }
      }
    ]
  };
}

module.exports = {
  searchAusbildungJobs,
  getAusbildungJobDetails
};
