



(function () {
    'use strict';

    /* =========================================
       CONFIGURATION
    ========================================= */

    var STEPS = [
        { key: 'cv', label: 'CV prepared', doc: 'CV', todo: 'Prepare your CV' },
        { key: 'cover', label: 'Cover letter ready', doc: 'cover letter', todo: 'Write the cover letter' },
        { key: 'certs', label: 'Certificates collected', doc: 'certificates', todo: 'Collect your certificates' },
        { key: 'submitted', label: 'Application submitted', derive: function (a) {
            return isSubmitted(a);
        }},
        { key: 'response', label: 'Response received', derive: function (a) {
            return ['interview', 'offer', 'rejected', 'accepted'].includes(normalizeStatus(a.status));
        }},
        { key: 'interview', label: 'Interview scheduled', derive: function (a) {
            return ['interview', 'offer'].includes(normalizeStatus(a.status));
        }}
    ];

    var DOCS = STEPS.slice(0, 3);
    var DAY = 86400000;

    var apps = [];
    var selected = null;
    var onlyAttention = false;

    var elements = {
        summary: document.getElementById('summary'),
        reminders: document.getElementById('reminders'),
        rows: document.getElementById('rows'),
        detail: document.getElementById('detail'),
        filter: document.getElementById('only-attention')
    };

    /* =========================================
       VALIDATION AND HELPERS
    ========================================= */

    function esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    }

    function normalizeStatus(status) {
        return String(status || '').trim().toLowerCase();
    }

    function isSubmitted(a) {
        var status = normalizeStatus(a.status);

        var submittedStatuses = [
            'applied',
            'submitted',
            'under review',
            'in review',
            'reviewing',
            'shortlisted',
            'interview',
            'offer',
            'rejected',
            'accepted'
        ];

        return submittedStatuses.includes(status) || !!parseDate(a.dateApplied);
    }

    function isClosed(a) {
        return ['rejected', 'withdrawn', 'cancelled', 'canceled']
            .includes(normalizeStatus(a.status));
    }

    function parseDate(value) {
        if (!value) return null;

        var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));

        if (!match) return null;

        var year = Number(match[1]);
        var month = Number(match[2]);
        var day = Number(match[3]);

        var date = new Date(year, month - 1, day);

        // Reject invalid dates such as February 31.
        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }

        return date;
    }

    function dayNumber(date) {
        return Math.floor(Date.UTC(
            date.getFullYear(),
            date.getMonth(),
            date.getDate()
        ) / DAY);
    }

    function today() {
        var now = new Date();

        return new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );
    }

    function daysBetween(first, second) {
        return dayNumber(second) - dayNumber(first);
    }

    function fmt(date) {
        return date
            ? date.toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric'
            })
            : '-';
    }

    function storageKey(id) {
        return 'readiness:' + id;
    }


       /* =========================================
       SERVER STORAGE
    ========================================= */

    var readinessCache = {};

    function load(id) {
        return readinessCache[String(id)] || {};
    }


        async function save(id, key, completed) {
        try {
            var response = await fetch(
                '/api/readiness/' + encodeURIComponent(id),
                {
                    method: 'PUT',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        key: key,
                        completed: completed
                    })
                }
            );

            if (!response.ok) {
                throw new Error('Could not save checklist.');
            }

            return true;

        } catch (error) {
            console.error('Could not save application checklist:', error);
            return false;
        }
    }
    /* =========================================
       APPLICATION STATE
    ========================================= */

    function state(a, saved) {
        var items = {};
        var done = 0;

        STEPS.forEach(function (step) {
            var value = saved[step.key] !== undefined
                ? saved[step.key] === true
                : (step.derive ? step.derive(a) : false);

            items[step.key] = value;

            if (value) done++;
        });

        var missing = DOCS.filter(function (step) {
            return !items[step.key];
        });

        var deadline = parseDate(a.deadline);
        var applied = parseDate(a.dateApplied);

        var days = deadline
            ? daysBetween(today(), deadline)
            : null;

        var daysSinceApplied = applied
            ? daysBetween(applied, today())
            : null;

        var submitted = items.submitted;
        var closed = isClosed(a);

        // Only unsubmitted applications are affected by
        // application deadline warnings.
        var overdue = !submitted && days !== null && days < 0;

        var approaching = !submitted &&
            days !== null &&
            days >= 0 &&
            days <= 3;

        // Follow up after 14 days without a response.
        var followUp = submitted &&
            !items.response &&
            daysSinceApplied !== null &&
            daysSinceApplied >= 14;

        var attention = !closed && (
            overdue ||
            approaching ||
            (!submitted && missing.length > 0) ||
            followUp
        );

        return {
            items: items,
            saved: saved,
            done: done,
            pct: Math.round(done / STEPS.length * 100),
            missing: missing,
            days: days,
            deadline: deadline,
            daysSinceApplied: daysSinceApplied,
            submitted: submitted,
            closed: closed,
            attention: attention,
            overdue: overdue,
            approaching: approaching,
            followUp: followUp
        };
    }

    /* =========================================
       DEADLINE TEXT
    ========================================= */

    function deadlineText(st) {
        if (st.days === null) return 'No deadline';

        if (st.days < 0) {
            var late = Math.abs(st.days);

            return 'Overdue by ' + late +
                (late === 1 ? ' day' : ' days');
        }

        if (st.days === 0) return 'Due today';

        if (st.days === 1) return 'Due tomorrow';

        return 'Due in ' + st.days + ' days';
    }

    /* =========================================
       NEXT RECOMMENDED ACTION
    ========================================= */

    function nextAction(a, st) {
        var items = st.items;

        if (st.closed) {
            return 'This application is closed. You can review the outcome and archive it.';
        }

        if (normalizeStatus(a.status) === 'offer') {
            return 'Review the offer carefully, check its terms and respond before the offer expires.';
        }

        if (!st.submitted) {
            if (st.missing.length) {
                return st.missing[0].todo + ' before submitting your application.';
            }

            if (st.overdue) {
                return 'Your application deadline has passed. Contact the employer to ask whether late applications are accepted.';
            }

            return 'Your application materials are ready. Submit your application' +
                (st.deadline ? ' before ' + fmt(st.deadline) : '') + '.';
        }

        if (!items.response) {
            if (st.followUp) {
                return 'It has been ' + st.daysSinceApplied +
                    ' days since you applied. Send a polite follow-up to the employer.';
            }

            return 'Your application has been submitted. Monitor your email and wait for the employer to respond.';
        }

        if (!items.interview) {
            return 'Respond to the employer and coordinate a suitable interview date.';
        }

        return 'Prepare for your interview by researching the company, reviewing the job description and preparing questions.';
    }

    /* =========================================
       RENDER SUMMARY
    ========================================= */

    function renderSummary(list) {
        var total = list.length;

        var average = total
            ? Math.round(list.reduce(function (sum, item) {
                return sum + item.st.pct;
            }, 0) / total)
            : 0;

        var attention = list.filter(function (item) {
            return item.st.attention;
        }).length;

        elements.summary.innerHTML = total
            ? '<b>' + total + '</b> applications &middot; ' +
              'average checklist completion <b>' + average + '%</b> &middot; ' +
              '<b>' + attention + '</b> need attention'
            : 'No applications yet. Add your first application in the tracker.';
    }

    /* =========================================
       RENDER DEADLINE REMINDERS
    ========================================= */

    function renderReminders(list) {
        var reminders = list.filter(function (item) {
            return !item.st.closed &&
                !item.st.submitted &&
                item.st.days !== null &&
                item.st.days <= 14;
        });

        reminders.sort(function (a, b) {
            return a.st.days - b.st.days;
        });

        elements.reminders.innerHTML = reminders.length
            ? reminders.map(function (item) {
              var colour = item.st.days < 0
    ? 'deadline-overdue'
    : item.st.days <= 3
        ? 'deadline-soon'
        : 'deadline-normal';

                return '<li data-id="' + esc(item.a.id) + '"' +
                    ' tabindex="0" role="button" aria-label="View ' +
                    esc(item.a.company) + ' deadline">' +
                    '<span>' + esc(item.a.company) + ' - ' +
                    esc(item.a.role) + '</span>' +
                    '<span class="' + colour + '">' +
                    deadlineText(item.st) + ' (' +
                    fmt(item.st.deadline) + ')</span></li>';

            }).join('')
            : '<li class="none">Nothing due in the next 14 days.</li>';
    }

    /* =========================================
       SORT APPLICATIONS
    ========================================= */

    function sortApplications(list) {
        return list.sort(function (a, b) {
            if (a.st.closed !== b.st.closed) {
                return a.st.closed ? 1 : -1;
            }

            var aDays = a.st.days === null ? 9999 : a.st.days;
            var bDays = b.st.days === null ? 9999 : b.st.days;

            // Unsubmitted urgent applications first.
            if (a.st.submitted !== b.st.submitted) {
                if (a.st.attention !== b.st.attention) {
                    return a.st.attention ? -1 : 1;
                }
            }

            return aDays - bDays || a.st.pct - b.st.pct;
        });
    }

    /* =========================================
       RENDER APPLICATION LIST
    ========================================= */

    function renderRows(list) {
        var shown = onlyAttention
            ? list.filter(function (item) {
                return item.st.attention;
            })
            : list;

        elements.rows.innerHTML = shown.length
            ? shown.map(function (item) {
                var a = item.a;
                var st = item.st;

                return '<li class="row' +
                    (String(a.id) === String(selected) ? ' sel' : '') +
                    '" data-id="' + esc(a.id) + '"' +
                    ' tabindex="0" role="button"' +
                    ' aria-pressed="' + (String(a.id) === String(selected)) + '"' +
                    ' aria-label="Select application for ' + esc(a.company) + '">' +

                    '<div class="row-top">' +
                    '<span class="row-title">' + esc(a.company) + '</span>' +
                    '<span class="row-pct">' + st.pct + '%</span>' +
                    '</div>' +

                    '<div class="row-sub">' +
                    esc(a.role) + ' &middot; ' +
                    (st.closed ? 'Closed' : deadlineText(st)) +
                    '</div>' +

                    '<div class="bar">' +
                    '<i class="readiness-progress-fill ' +
                   (st.pct === 100 ? 'full' : '') + '"></i>' +
                    '</div>' +

                    '</li>';

            }).join('')
            : '<li class="empty">' +
                (apps.length
                    ? 'Nothing needs attention right now.'
                    : 'Add an application in the tracker first.') +
                '</li>';
                        elements.rows.querySelectorAll('.readiness-progress-fill').forEach(function (bar, index) {
            bar.style.width = shown[index].st.pct + '%';
        });
    }

    /* =========================================
       RENDER APPLICATION DETAILS
    ========================================= */

    function renderDetail(item) {
        var box = elements.detail;

        if (!item) {
            box.innerHTML =
                '<div class="empty readiness-empty">' +
                'Select an application to see its checklist.' +
                '</div>';

            return;
        }

        var a = item.a;
        var st = item.st;
        var html = '';

        html += '<h3>' + esc(a.company) + '</h3>';

        html += '<div class="meta">' +
            esc(a.role) + ' &middot; ' +
            esc(a.status || 'No status') +
            ' &middot; Applied ' +
            fmt(parseDate(a.dateApplied)) +
            '</div>';

        html += '<div class="score">' +
            '<span class="big">' + st.pct + '%</span>' +

               '<div class="bar"><i class="readiness-progress-fill ' +
                (st.pct === 100 ? 'full' : '') + '"></i></div>' +

            '<span class="row-sub">' +
            st.done + ' of ' + STEPS.length +
            '</span></div>';

        html += '<div class="next">' +
            '<small>Next recommended action</small>' +
            esc(nextAction(a, st)) +
            '</div>';

        // Missing documents only matter before submission.
        if (!st.closed && !st.submitted && st.missing.length) {
            html += '<div class="warn">' +
                '<small>Missing documents</small>' +
                '<p>' +
                st.missing.map(function (step) {
                    return esc(step.doc);
                }).join(', ') +
                '</p></div>';
        }

        // Application deadline warnings only before submission.
        if (!st.closed && !st.submitted && st.days !== null && st.days <= 3) {
            html += '<div class="warn ' +
                (st.days < 0 ? 'bad' : '') +
                '"><small>Application deadline</small>' +
                '<p>' + deadlineText(st) +
                ' - ' + fmt(st.deadline) +
                '</p></div>';
        } else if (st.deadline && !st.closed && !st.submitted) {
            html += '<div class="meta">' +
                'Application deadline: ' + fmt(st.deadline) +
                ' (' + deadlineText(st).toLowerCase() + ')' +
                '</div>';
        }

        if (st.followUp) {
            html += '<div class="warn">' +
                '<small>Follow-up reminder</small>' +
                '<p>No response received after ' +
                st.daysSinceApplied + ' days.</p>' +
                '</div>';
        }

        // Checklist
        html += '<ul class="checks">' +
            STEPS.map(function (step) {
                var checked = st.items[step.key];
                var manuallySaved = st.saved[step.key] !== undefined;

                return '<li class="' +
                    (checked ? 'done' : '') + '">' +

                    '<label>' +
                    '<input type="checkbox" data-key="' +
                    step.key + '"' +
                    (checked ? ' checked' : '') +
                    ' aria-label="' + esc(step.label) + '">' +

                    '<span>' + esc(step.label) + '</span>' +

                    (!manuallySaved && step.derive && checked
                        ? '<em>From status</em>'
                        : '') +

                    '</label></li>';
            }).join('') +
            '</ul>';

        box.innerHTML = html;

var detailProgress = box.querySelector('.readiness-progress-fill');
if (detailProgress) {
    detailProgress.style.width = st.pct + '%';
}
    }

    /* =========================================
       MAIN RENDER FUNCTION
    ========================================= */

    function render() {
        var list = apps.map(function (a) {
            var saved = load(a.id);

            return {
                a: a,
                st: state(a, saved)
            };
        });

        renderSummary(list);
        renderReminders(list);

        sortApplications(list);

        renderRows(list);

        var selectedItem = list.find(function (item) {
            return String(item.a.id) === String(selected);
        });

        renderDetail(selectedItem || null);
    }

    /* =========================================
       APPLICATION SELECTION
    ========================================= */

    function selectApplication(id) {
        selected = String(id);

        try {
            history.replaceState(
                null,
                '',
                location.pathname + location.search +
                '#' + encodeURIComponent(selected)
            );
        } catch (error) {
            // Selection still works if history updates are unavailable.
        }

        render();
    }

    document.addEventListener('click', function (event) {
        var target = event.target.closest('[data-id]');

        if (!target) return;

        selectApplication(target.getAttribute('data-id'));
    });

    // Keyboard accessibility: Enter or Space selects an application.
    document.addEventListener('keydown', function (event) {
        var target = event.target.closest('[data-id]');

        if (!target) return;

        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();

            selectApplication(target.getAttribute('data-id'));
        }
    });

    /* =========================================
       CHECKLIST AND FILTER EVENTS
    ========================================= */

    document.addEventListener('change', async function (event) {

        if (event.target.id === 'only-attention') {
            onlyAttention = event.target.checked;
            render();
            return;
        }

        var key = event.target.getAttribute('data-key');

        if (!key || selected === null) return;

                var validKey = ['cv', 'cover', 'certs'].includes(key);

        if (!validKey) return;

        var saved = load(selected);
        var previousValue = saved[key];
        var newValue = event.target.checked;

        saved[key] = newValue;
        render();

        var success = await save(selected, key, newValue);

        if (!success) {
            if (previousValue === undefined) {
                delete saved[key];
            } else {
                saved[key] = previousValue;
            }

            render();
            alert('Could not save checklist progress. Please try again.');
        }
    });

    /* =========================================
       INITIALIZE APPLICATIONS
    ========================================= */

    fetch('/api/applications')
        .then(function (response) {
            if (!response.ok) {
                throw new Error('Server error: ' + response.status);
            }

            return response.json();
        })
        .then(async function (data) {

            if (!Array.isArray(data)) {
                throw new Error('Invalid application data.');
            }


                       // Load each application's saved checklist before rendering.
            apps = data.filter(function (a) {
    return a &&
        a.id !== undefined &&
        a.id !== null &&
        String(a.id).trim() !== '';
});

// Load each application's saved checklist before rendering.
await Promise.all(apps.map(async function (app) {
    var response = await fetch(
        '/api/readiness/' + encodeURIComponent(app.id),
        { credentials: 'same-origin' }
    );

    if (!response.ok) {
        throw new Error(
            'Could not load checklist for application ' + app.id
        );
    }

    var result = await response.json();

    readinessCache[String(app.id)] =
        result.items && typeof result.items === 'object'
            ? result.items
            : {};
}));

            // Restore previously selected application.
            try {
                var fromHash = decodeURIComponent(
                    location.hash.slice(1)
                );

                if (fromHash && apps.some(function (a) {
                    return String(a.id) === fromHash;
                })) {
                    selected = fromHash;
                }
            } catch (error) {
                selected = null;
            }

            // Keep the filter synchronized with its checkbox.
            if (elements.filter) {
                elements.filter.checked = onlyAttention;
            }

            render();
        })
        .catch(function (error) {
            console.error('Application loading failed:', error);

            elements.summary.innerHTML =
                '<span class="readiness-error">' +
                'Could not load applications. Start the server ' +
                'and open this page through it.' +
                '</span>';

            elements.reminders.innerHTML =
                '<li class="none">Reminders unavailable.</li>';

            elements.rows.innerHTML =
                '<li class="empty">Unable to load applications.</li>';

            renderDetail(null);
        });

})();
