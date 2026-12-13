
const https = require('https');

// const url =
//   'https://rest.arbeitsagentur.de/infosysbub/absuche/pc/v1/ausbildungsangebot?sty=0&ids=2927&page=0&size=1';
const url =
  'https://rest.arbeitsagentur.de/infosysbub/absuche/pc/v1/ausbildungsangebot?sty=0&ids=2927&page=0&size=5';

const request = https.get(url, {
  headers: {
    'X-API-Key': 'infosysbub-absuche',
    // 'Accept': 'application/hal+json',
    'Accept': 'application/json',
    'User-Agent': 'Mozilla/5.0',
    'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8'
  }
}, response => {
  let body = '';

  response.on('data', chunk => {
    body += chunk;
  });

  response.on('end', () => {
    console.log('HTTP STATUS:', response.statusCode);

    if (response.statusCode !== 200) {
      console.log(body.slice(0, 1000));
      return;
    }

    try {
      const data = JSON.parse(body);
      const records = data._embedded?.termine || [];

      console.log('TOTAL MATCHES:', data.page?.totalElements);
      console.log('RECORD COUNT:', records.length);

      for (const item of records) {
        console.log('ID:', item.id);
        console.log('TITLE:', item.angebot?.titel);
        console.log('PROVIDER:', item.angebot?.bildungsanbieter?.name);
        console.log('LOCATION:', item.adresse?.ortStrasse?.name);
        console.log('START:', item.beginn);
        console.log('LINK:', item.link || item.angebot?.link);
      }
    } catch (error) {
      console.log('INVALID JSON:', error.message);
    }
  });
});

request.setTimeout(20000, () => {
  request.destroy(new Error('Request timed out'));
});

request.on('error', error => {
  console.error('REQUEST ERROR:', error.message);
});
