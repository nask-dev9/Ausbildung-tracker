/*
const { searchBAJobs, getBAJobDetails } = require('./ba');

async function searchAllSources(options = {}) {
  const jobs = [];

  try {
    const baJobs = await searchBAJobs(options);

    if (Array.isArray(baJobs)) {
      jobs.push(...baJobs);
    }
  } catch (error) {
    console.error('BA source error:', error.message);
  }

  return jobs;
}

module.exports = {
  searchAllSources,
  getBAJobDetails
};
*/
/*
const { searchBAJobs, getBAJobDetails } = require('./ba');

async function searchAllSources(options = {}) {
  const jobs = [];

  try {
    const baJobs = await searchBAJobs(options);
  console.log('SEARCH ALL SOURCES - BA JOBS:', baJobs.length);

    if (Array.isArray(baJobs)) {
      jobs.push(...baJobs);
    }
  } catch (error) {
    console.error('BA source error:', error.message);
  }

  return jobs;
}
 */


    // const { searchBAJobs, getBAJobDetails } = require('./ba');
    // SMALL CHANGES
    const {
  searchBAJobs,
  getBAJobDetails,
  getSourceHealth
} = require('./ba');

    const {
    searchAusbildungJobs,
    getAusbildungJobDetails
  } = require('./ausbildung');



  //   async function searchAllSources(options = {}) {
  //   const jobs = [];

  //   // BA is currently our only active source.
  //   if (options.source === 'BA' || options.source === 'all') {
  //     try {
  //       const baJobs = await searchBAJobs(options);

  //       console.log('SEARCH ALL SOURCES - BA JOBS:', baJobs.length);

  //       if (Array.isArray(baJobs)) {
  //         jobs.push(...baJobs);
  //       }
  //     } catch (error) {
  //       console.error('BA source error:', error.message);
  //     }
  //   }

  //   return jobs;
  // }

async function searchAllSources(options = {}) {
  const jobs = [];
  const source = options.source || 'all';

  if (source === 'all' || source === 'BA') {
    try {
      const baJobs = await searchBAJobs(options);

      if (Array.isArray(baJobs)) {
        jobs.push(...baJobs);
      }
    } catch (error) {
      console.error('BA source error:', error.message);
    }
  }

  if (source === 'all' || source === 'AUSBILDUNG') {
    try {
      const ausbildungJobs = await searchAusbildungJobs(options);

      if (Array.isArray(ausbildungJobs)) {
        jobs.push(...ausbildungJobs);
      }
    } catch (error) {
      console.error('Ausbildung source error:', error.message);
    }
  }

  return jobs;
}


//  SMALL CHANGES
 module.exports = {
  searchAllSources,
  getBAJobDetails,
  getAusbildungJobDetails,
  getSourceHealth
};
