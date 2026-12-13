(function () {
    var $ = function (id) { return document.getElementById(id); };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function pad(n) { return (n < 10 ? '0' : '') + n; }

    /* ---------------------------------------------------------- tabs */
    function showTab(name) {
        ['letter', 'lists', 'words'].forEach(function (t) { $('tab-' + t).hidden = (t !== name); });
        document.querySelectorAll('.tab').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === name ? 'true' : 'false'); });
        history.replaceState(null, '', '#' + name);
    }
    document.querySelectorAll('.tab').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); }); });
    var startTab = location.hash.slice(1);
    showTab(['letter', 'lists', 'words'].indexOf(startTab) > -1 ? startTab : 'letter');

    /* ---------------------------------------------------------- saved profile */
    var PROFILE = ['f-name', 'f-street', 'f-city', 'f-email', 'f-phone', 'f-qual', 'f-status', 'f-edudate', 'f-german', 'f-skills'];
        var profileSaveTimer;

    function saveAssistantProfile() {
        var profile = {};

        PROFILE.forEach(function (id) {
            profile[id] = $(id).value;
        });

        fetch('/api/assistant/profile', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profile)
        }).then(function (response) {
            if (!response.ok) {
                throw new Error('Could not save assistant profile.');
            }
        }).catch(function (error) {
            console.error('Assistant profile save failed:', error);
        });
    }

    fetch('/api/assistant/profile', {
        credentials: 'same-origin'
    })
    .then(function (response) {
        if (!response.ok) {
            throw new Error('Could not load assistant profile.');
        }
        return response.json();
    })
    .then(function (data) {
        var saved = data.profile || {};

        PROFILE.forEach(function (id) {
            if (typeof saved[id] === 'string') {
                $(id).value = saved[id];
            }

            $(id).addEventListener('input', function () {
                clearTimeout(profileSaveTimer);
                profileSaveTimer = setTimeout(saveAssistantProfile, 600);
            });
        });
    })
    .catch(function (error) {
        console.error('Assistant profile load failed:', error);
    });

    /* ---------------------------------------------------------- vacancies */
    var vacancies = [];
    function addVacancy(group, v) { if (v.company || v.role) vacancies.push({ group: group, v: v }); }
    function fillPicker() {
        var sel = $('v-pick'); sel.innerHTML = '<option value="">Enter manually</option>';
        ['Your applications', 'Saved jobs'].forEach(function (g) {
            var items = vacancies.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return o.x.group === g; });
            if (!items.length) return;
            var og = document.createElement('optgroup'); og.label = g;
            items.forEach(function (o) { var op = document.createElement('option'); op.value = o.i; op.textContent = (o.x.v.company || '?') + ' - ' + (o.x.v.role || '?'); og.appendChild(op); });
            sel.appendChild(og);
        });
    }
    function detectField(text) {
        var t = (text || '').toLowerCase();
        if (/anwendung/.test(t)) return 'Anwendungsentwicklung';
        if (/systemintegr/.test(t)) return 'Systemintegration';
        if (/elektronik/.test(t)) return 'IT-System-Elektroniker';
        if (/daten|prozess/.test(t)) return 'Daten- und Prozessanalyse';
        if (/vernetz/.test(t)) return 'Digitale Vernetzung';
        if (/digitalisierung/.test(t)) return 'Digitalisierungsmanagement';
        if (/kaufm|kauffrau|systemmanagement/.test(t)) return 'IT-Systemmanagement';
        return '';
    }
    // "Fachinformatiker Anwendungsentwicklung" -> "Fachinformatiker/in für Anwendungsentwicklung"
    function normRole(r) { return r.replace(/^Fachinformatiker(?:\/in|in)?\s+(?:für\s+)?(?=\S)/i, 'Fachinformatiker/in für '); }
    $('v-pick').addEventListener('change', function () {
        var x = vacancies[this.value]; if (!x) return; var v = x.v;
        $('v-company').value = v.company || ''; $('v-role').value = normRole(v.role || ''); $('v-location').value = v.location || '';
        $('v-start').value = /^\d{4}-\d{2}-\d{2}/.test(v.start || '') ? v.start.slice(0, 10) : '';
        $('v-ref').value = v.ref || '';
        $('v-field').value = detectField(v.field + ' ' + v.role);
        updateMatch();
    });
    $('v-sal').addEventListener('change', function () { $('v-contact-wrap').hidden = !this.value; });

    fetch('/api/saved-jobs')
    .then(function (r) {
        if (!r.ok) throw new Error('Could not load saved jobs.');
        return r.json();
    })
    .then(function (data) {
        var sj = Array.isArray(data.savedJobs) ? data.savedJobs : [];

        sj.forEach(function (j) {
            addVacancy('Saved jobs', {
                company: j.company,
                role: j.title || j.role,
                location: j.location,
                start: j.startDate,
                ref: j.referenceNumber || j.refnr,
                field: j.field
            });
        });

        fillPicker();
    })
    .catch(function (e) {
        console.error('Assistant saved jobs error:', e);
    });
    fillPicker();
    fetch('/api/applications').then(function (r) { return r.ok ? r.json() : []; }).then(function (data) {
        (Array.isArray(data) ? data : []).forEach(function (a) { addVacancy('Your applications', { company: a.company, role: a.role }); });
        vacancies.sort(function (a, b) { return a.group < b.group ? 1 : a.group > b.group ? -1 : 0; });
        fillPicker();
    }).catch(function () { });

    /* ---------------------------------------------------------- letter */
    var INTEREST = {
        'Anwendungsentwicklung': 'Besonders reizt mich die Softwareentwicklung: Ich möchte lernen, wie aus einer Idee Schritt für Schritt ein funktionierendes Programm entsteht, und mich in Programmiersprachen und Methoden der Softwareentwicklung einarbeiten.',
        'Systemintegration': 'Mich fasziniert, wie Hardware, Software, Netzwerke und Server zu einem stabilen Gesamtsystem zusammenarbeiten. In der Ausbildung möchte ich lernen, IT-Systeme einzurichten, zu betreuen und Fehler gezielt zu beheben.',
        'IT-System-Elektroniker': 'Mich begeistert die Verbindung von Elektronik und Informationstechnik. Ich möchte lernen, IT-Geräte und Netzwerke zu installieren, in Betrieb zu nehmen und zu warten.',
        'Daten- und Prozessanalyse': 'Ich interessiere mich dafür, Daten zu analysieren und Geschäftsprozesse so aufzubereiten, dass Unternehmen bessere Entscheidungen treffen können.',
        'Digitale Vernetzung': 'Mich interessiert die Vernetzung von Geräten, Maschinen und Systemen, zum Beispiel im Internet der Dinge, und wie sie sicher und zuverlässig zusammenarbeiten.',
        'Digitalisierungsmanagement': 'Mich reizt die Aufgabe, Digitalisierungsprojekte zu begleiten und Fachabteilungen und IT miteinander zu verbinden.',
        'IT-Systemmanagement': 'Die Kombination aus IT und kaufmännischen Aufgaben spricht mich besonders an: Ich möchte IT-Lösungen planen, beschaffen und im Unternehmen einführen.',
        '': 'Mich begeistert Informationstechnik, und ich möchte diese Begeisterung zu meinem Beruf machen.'
    };
    var ARTICLE = { 'Hauptschulabschluss': 'meinen', 'Realschulabschluss': 'meinen', 'Abitur': 'mein', 'Fachhochschulreife': 'meine' };

    function v(id) { return ($(id).value || '').trim(); }
    function ph(text) { return '[' + text + ']'; }
    function or(val, label) { return val || ph(label); }
    function deDate(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
    function listFrom(s) { return (s || '').split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean); }

    function matchInfo() {
        var ad = listFrom(v('v-ad')), skills = listFrom(v('f-skills')).map(function (s) { return s.toLowerCase(); });
        var yes = [], no = [];
        ad.forEach(function (k) {
            var kl = k.toLowerCase();
            var hit = skills.some(function (s) { return s === kl || s.indexOf(kl) > -1 || kl.indexOf(s) > -1; });
            (hit ? yes : no).push(k);
        });
        return { yes: yes, no: no, any: ad.length > 0 };
    }
    function updateMatch() {
        var m = matchInfo(), box = $('match');
        if (!m.any) { box.innerHTML = ''; return; }
        box.innerHTML = '<b>Requirements check</b><br>' +
            m.yes.map(function (k) { return '<span class="tag yes">' + esc(k) + '</span>'; }).join('') +
            m.no.map(function (k) { return '<span class="tag no">' + esc(k) + '</span>'; }).join('') +
            (m.no.length ? '<span class="hint">Red = not in your skills list. If you really have this skill, add it; if not, do not claim it.</span>' : '');
    }

    function build() {
        var company = or(v('v-company'), 'Firma'), loc = v('v-location'), role = or(v('v-role'), 'Berufsbezeichnung');
        var field = v('v-field'), startIso = v('v-start'), start = deDate(startIso), ref = v('v-ref');
        var cityRaw = v('f-city'), place = cityRaw.replace(/^\d{4,5}\s*/, '').trim();
        var now = new Date(), today = pad(now.getDate()) + '.' + pad(now.getMonth() + 1) + '.' + now.getFullYear();
        var name = or(v('f-name'), 'Ihr Name');
        var L = [];

        // sender
        L.push(name, or(v('f-street'), 'Straße und Hausnummer'), or(cityRaw, 'PLZ und Ort'));
        if (v('f-phone')) L.push('Tel.: ' + v('f-phone'));
        L.push(or(v('f-email'), 'E-Mail-Adresse'), '');

        // recipient
        var sal = v('v-sal'), contact = v('v-contact');
        L.push(company);
        L.push(sal ? 'z. Hd. ' + sal + ' ' + or(contact, 'Nachname') : 'Personalabteilung');
        L.push(ph('Straße und Hausnummer des Unternehmens'));
        L.push(ph('PLZ') + ' ' + (loc || ph('Ort')), '');

        // place and date
        L.push(or(place, 'Ihr Ort') + ', ' + today, '');

        // subject
        var roleText = /\([mwfdx\/*]+\)/i.test(role) ? role : role + ' (m/w/d)';
        L.push('Bewerbung um einen Ausbildungsplatz als ' + roleText + (start ? ' ab dem ' + start : ''));
        if (ref) L.push('Ihre Referenznummer: ' + ref);
        L.push('');

        // salutation
        if (sal === 'Frau') L.push('Sehr geehrte Frau ' + or(contact, 'Nachname') + ',');
        else if (sal === 'Herr') L.push('Sehr geehrter Herr ' + or(contact, 'Nachname') + ',');
        else L.push('Sehr geehrte Damen und Herren,');
        L.push('');

        // 1 intro
        L.push('mit großem Interesse habe ich Ihre Anzeige für einen Ausbildungsplatz als ' + roleText.replace(/\s*\(m\/w\/d\)$/, '') + ' gelesen. Gerne möchte ich meine Ausbildung bei ' + company + (loc ? ' in ' + loc : '') + ' absolvieren.', '');

        // 2 motivation, tailored to the field and the company
        var why = v('v-why') || ph('Warum gerade ' + (v('v-company') || 'dieses Unternehmen') + '? Ein bis zwei Sätze zum Unternehmen');
        L.push((INTEREST[field] || INTEREST['']) + ' ' + why, '');

        // 3 qualification
        var qual = v('f-qual'), date = v('f-edudate'), s3 = [];
        if (qual) {
            var art = ARTICLE[qual];
            if (art) s3.push(v('f-status') === 'planned' ? 'Im ' + or(date, 'Monat Jahr') + ' werde ich voraussichtlich ' + art + ' ' + qual + ' erwerben.' : 'Im ' + or(date, 'Monat Jahr') + ' habe ich ' + art + ' ' + qual + ' erworben.');
            else s3.push('Mein Schulabschluss: ' + qual + (date ? ' (' + date + ')' : '') + '.');
        } else s3.push(ph('Ihr Schulabschluss und wann Sie ihn erreichen'));
        var g = v('f-german');
        if (g === 'Muttersprache') s3.push('Deutsch ist meine Muttersprache.');
        else if (g) s3.push('Meine Deutschkenntnisse entsprechen dem Niveau ' + g + ' des Gemeinsamen Europäischen Referenzrahmens.');
        var skills = listFrom(v('f-skills'));
        if (skills.length) s3.push('Kenntnisse bringe ich bereits in folgenden Bereichen mit: ' + skills.join(', ') + '.');
        var m = matchInfo();
        if (m.yes.length) s3.push('Besonders freue ich mich darauf, meine Kenntnisse in ' + m.yes.join(', ') + ', die auch in Ihrer Anzeige genannt werden, in der Ausbildung weiter auszubauen.');
        L.push(s3.join(' '), '');

        // 4 closing
        L.push('Über eine Einladung zu einem persönlichen Gespräch freue ich mich sehr.' + (start ? ' Ein Ausbildungsbeginn zum ' + start + ' ist für mich möglich.' : ''), '');
        L.push('Mit freundlichen Grüßen', '', name, '', 'Anlagen', 'Lebenslauf', 'Schulzeugnis');
        return L.join('\n');
    }

    /* draft, review gate, export */
    var dirty = false;
    function placeholders() { return ($('draft').value.match(/\[[^\]\n]+\]/g) || []); }
    function words() { var t = $('draft').value.trim(); return t ? t.split(/\s+/).length : 0; }
    function gate() {
        var d = $('draft').value.trim(), ph_ = placeholders();
        $('wc').textContent = words() + ' words';
        $('left').innerHTML = !d ? '' : ph_.length
            ? '<div class="left">' + ph_.length + ' placeholder' + (ph_.length > 1 ? 's' : '') + ' still to fill: ' + esc(ph_.slice(0, 4).join(' ')) + (ph_.length > 4 ? ' ...' : '') + '</div>'
            : '<div class="okline">No placeholders left.</div>';
        var canReview = d && !ph_.length;
        $('reviewed').disabled = !canReview;
        if (!canReview) $('reviewed').checked = false;
        var ok = canReview && $('reviewed').checked;
        ['btn-copy', 'btn-dl', 'btn-print'].forEach(function (id) { $(id).disabled = !ok; });
    }
    $('draft').addEventListener('input', function () { dirty = true; $('reviewed').checked = false; gate(); });
    $('reviewed').addEventListener('change', gate);
    ['v-ad', 'f-skills'].forEach(function (id) { $(id).addEventListener('input', updateMatch); });

    $('btn-generate').addEventListener('click', function () {
        if (dirty && $('draft').value.trim() && !confirm('Generating a new draft replaces the text you edited. Continue?')) return;
        $('draft').value = build(); dirty = false; $('reviewed').checked = false; updateMatch(); gate();
        $('draft').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    $('btn-copy').addEventListener('click', function () {
        var b = this, t = $('draft').value;
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(function () { $('draft').select(); document.execCommand('copy'); }).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy text'; }, 1500); });
    });
    $('btn-dl').addEventListener('click', function () {
        var a = document.createElement('a'), c = (v('v-company') || 'Bewerbung').replace(/[^\wäöüÄÖÜß-]+/g, '_');
        a.href = URL.createObjectURL(new Blob([$('draft').value], { type: 'text/plain;charset=utf-8' }));
        a.download = 'Anschreiben_' + c + '.txt'; document.body.appendChild(a); a.click(); a.remove();
    });
    $('btn-print').addEventListener('click', function () { $('print').textContent = $('draft').value; window.print(); });
    gate();

    /* ---------------------------------------------------------- checklists */
    var CV = [
        ['cv1', 'Tabular layout, newest entry first', 'German CVs are lists with dates on the left, not paragraphs.'],
        ['cv2', 'Contact details are correct', 'Name, address, phone and a serious email address.'],
        ['cv3', 'School education with dates', 'Include the qualification you have or expect, and the date.'],
        ['cv4', 'Internships and work experience', 'With dates and one line about your tasks.'],
        ['cv5', 'IT skills and languages with levels', 'Use honest levels. For German use A1 to C2.'],
        ['cv6', 'Interests: only a few, short', 'Choose one to three that are real and fit the job.'],
        ['cv7', 'Place and date at the end', 'Add a signature only for paper applications.'],
        ['cv8', 'Photo only if you want to', 'A photo is not required. If you add one, use a neutral, recent one.'],
        ['cv9', 'Maximum two pages, saved as PDF', 'Same font and style as the cover letter.'],
        ['cv10', 'Someone else has proofread it', 'Spelling mistakes are a common reason for rejection.']
    ];
    var DOCS = [
        ['d1', 'Cover letter (Anschreiben)', 'One page, written for this vacancy and the right contact person.'],
        ['d2', 'Latest school report (Zeugnis)', 'The most recent one; add the one before if the job ad asks for it.'],
        ['d3', 'Final school certificate', 'Only if you have already finished school.'],
        ['d4', 'Internship confirmations or references', 'Any confirmation that shows what you did.'],
        ['d5', 'Language and IT certificates', 'For example a German level certificate or an IT course.'],
        ['d6', 'Recognition of foreign certificates', 'Only if your school certificate is from another country.'],
        ['d7', 'One PDF, clear file name', 'For example Nachname_Vorname_Bewerbung.pdf. Check the size limit in the ad.'],
        ['d8', 'Reference number and contact person used', 'Put the reference number in the subject line and use the name from the ad.'],
        ['d9', 'Deadline noted in your tracker', 'Send before the Bewerbungsfrist, not on the last day.']
    ];

        var ticks = {};

    function saveAssistantChecks() {
        fetch('/api/assistant/checks', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(ticks)
        }).then(function (response) {
            if (!response.ok) {
                throw new Error('Could not save checklist.');
            }
        }).catch(function (error) {
            console.error('Assistant checklist save failed:', error);
        });
    }

    function drawList(items, ulId, progId) {
        var done = items.filter(function (i) { return ticks[i[0]]; }).length;
        $(progId).innerHTML = '<div class="progress">' + done + ' of ' + items.length + ' done</div><div class="bar"><i></i></div>';
        $(progId).querySelector('.bar i').style.width = (items.length ? Math.round(done / items.length * 100) : 0) + '%';
        $(ulId).innerHTML = items.map(function (i) {
            return '<li class="' + (ticks[i[0]] ? 'done' : '') + '"><label><input type="checkbox" data-id="' + i[0] + '"' + (ticks[i[0]] ? ' checked' : '') + '><span><b>' + esc(i[1]) + '</b><small>' + esc(i[2]) + '</small></span></label></li>';
        }).join('');
    }

    function drawLists() {
        drawList(CV, 'cv-list', 'cv-progress');
        drawList(DOCS, 'doc-list', 'doc-progress');
    }

    $('tab-lists').addEventListener('change', function (e) {
        var id = e.target.getAttribute('data-id');

        if (id) {
            ticks[id] = e.target.checked;
            drawLists();
            saveAssistantChecks();
        }
    });

    fetch('/api/assistant/checks', {
        credentials: 'same-origin'
    })
    .then(function (response) {
        if (!response.ok) {
            throw new Error('Could not load checklist.');
        }
        return response.json();
    })
    .then(function (data) {
        ticks = data.checks || {};
        drawLists();
    })
    .catch(function (error) {
        console.error('Assistant checklist load failed:', error);
        drawLists();
    });
    /* ---------------------------------------------------------- glossary */
    var TERMS = [
        ['Anschreiben', 'cover letter', 'One page that says why you want this training and why you fit. Also called Bewerbungsschreiben.', 'Im Anschreiben erkläre ich meine Motivation.'],
        ['Lebenslauf', 'CV, résumé', 'A table of your education and experience, newest first. Usually up to two pages.', 'Mein Lebenslauf ist tabellarisch aufgebaut.'],
        ['Bewerbungsunterlagen', 'application documents', 'Everything you send: cover letter, CV and certificates. Also called Bewerbungsmappe.', 'Bitte senden Sie uns Ihre vollständigen Bewerbungsunterlagen.'],
        ['Anlagen', 'attachments', 'The documents attached to your letter. They are listed at the bottom of the cover letter.', 'Anlagen: Lebenslauf, Zeugnis'],
        ['Zeugnis', 'certificate, school report', 'Shows your grades or your qualification. Schulzeugnis is the school report.', 'Bitte legen Sie Ihr letztes Zeugnis bei.'],
        ['Hauptschulabschluss', 'lower secondary school certificate', 'School qualification after grade 9 (in some states grade 10).', null],
        ['Realschulabschluss', 'intermediate school certificate', 'Often called Mittlere Reife. It is the most common requirement for IT trainings.', null],
        ['Abitur', 'university entrance qualification', 'The final qualification of Gymnasium, usually after grade 12 or 13.', null],
        ['Fachhochschulreife', 'entrance qualification for universities of applied sciences', 'Allows you to study at a Fachhochschule. Some people get it after a technical school.', null],
        ['Ausbildung', 'vocational training', 'Paid training in a company, usually two to three and a half years, for a recognised profession.', 'Ich suche eine Ausbildung im IT-Bereich.'],
        ['Duales System', 'dual training system', 'You learn in the company and, at the same time, at a vocational school.', null],
        ['Berufsschule', 'vocational school', 'Part of your training: you attend school on certain days or weeks, and the rest of the time you work in the company.', null],
        ['Duales Studium', 'dual study programme', 'A university degree combined with working in a company. It is different from an Ausbildung.', null],
        ['Ausbildungsvergütung', 'training pay', 'The monthly money you get as a trainee. It rises each year of training.', 'Die Ausbildungsvergütung steht im Ausbildungsvertrag.'],
        ['Ausbildungsvertrag', 'training contract', 'The contract between you and the company. It names start date, pay and holiday.', null],
        ['Probezeit', 'probation period', 'The first weeks of training when both sides can end the contract easily. By law it is one to four months.', null],
        ['Ausbildungsbeginn', 'start of training', 'The first day of your training, often in August or September.', 'Der Ausbildungsbeginn ist am 1. September.'],
        ['Bewerbungsfrist', 'application deadline', 'The last day to send your application.', 'Die Bewerbungsfrist endet am 31. Oktober.'],
        ['Stellenanzeige', 'job ad', 'The advertisement for a vacancy. It lists tasks, requirements and how to apply.', null],
        ['Referenznummer', 'reference number', 'Also Kennziffer. A number from the ad that you write in your subject line so they find the right vacancy.', null],
        ['Ansprechperson', 'contact person', 'The person named in the ad. Use their name in your salutation if you can.', null],
        ['Anrede', 'salutation', 'How the letter starts. If you do not know the name: "Sehr geehrte Damen und Herren,".', 'Sehr geehrte Frau Müller,'],
        ['Betreff', 'subject line', 'The first line above your letter text. It says what you apply for.', 'Bewerbung um einen Ausbildungsplatz als Fachinformatiker/in'],
        ['(m/w/d)', 'male / female / diverse', 'Means the job is open to everyone. You can apply whatever your gender.', null],
        ['Initiativbewerbung', 'unsolicited application', 'You apply although the company has not advertised a vacancy.', null],
        ['Vorstellungsgespräch', 'job interview', 'The meeting in which the company gets to know you.', 'Ich freue mich auf das Vorstellungsgespräch.'],
        ['Einstellungstest', 'aptitude test', 'A test some companies use before or after the interview, for example logic, maths and German.', null],
        ['Zusage / Absage', 'acceptance / rejection', 'The answer from the company. A Zusage is a yes, an Absage is a no.', null],
        ['Praktikum', 'internship', 'A short period of work experience. It is a good addition to your CV.', null],
        ['Fachinformatiker/in Anwendungsentwicklung', 'IT specialist, application development', 'Three-year training in software development: programming, databases and software projects.', null],
        ['Fachinformatiker/in Systemintegration', 'IT specialist, system integration', 'Three-year training in IT systems, networks and servers: setting up, running and repairing them.', null],
        ['IT-Systemelektroniker/in', 'IT systems electronics technician', 'Three-year training that mixes electronics and IT: installing and maintaining IT and network technology.', null],
        ['Kaufmann/Kauffrau für IT-Systemmanagement', 'IT systems management clerk', 'Three-year training that combines IT with business tasks such as planning, buying and advising customers.', null],
        ['IHK', 'chamber of commerce and industry', 'Industrie- und Handelskammer. It registers your training contract and organises the final exam for most IT professions.', null],
        ['Abschlussprüfung', 'final exam', 'The exam at the end of your training. If you pass, you receive your professional qualification.', null],
        ['Sprachniveau A1 bis C2', 'language level', 'The European scale for language skills. B1 and B2 are often asked for in training; C2 is the highest.', 'Meine Deutschkenntnisse entsprechen dem Niveau B2.'],
        ['Anerkennung', 'recognition of foreign qualifications', 'The official check that says how your foreign certificate compares to a German one.', null],
        ['Bundesagentur für Arbeit', 'Federal Employment Agency', 'The public job agency. Many vacancies on job boards come from its database. It also offers career advice.', null],
        ['Mit freundlichen Grüßen', 'kind regards', 'The standard closing of a formal letter or email.', null]
    ];
    function drawTerms(q) {
        q = (q || '').toLowerCase();
        var list = TERMS.filter(function (t) { return !q || (t[0] + ' ' + t[1] + ' ' + t[2]).toLowerCase().indexOf(q) > -1; });
        $('terms').innerHTML = list.length ? list.map(function (t) {
            return '<li><span class="de">' + esc(t[0]) + '</span><span class="en">' + esc(t[1]) + '</span><p>' + esc(t[2]) + '</p>' + (t[3] ? '<p class="ex">' + esc(t[3]) + '</p>' : '') + '</li>';
        }).join('') : '<li class="empty">No word found. Try a different spelling.</li>';
    }
    $('term-search').addEventListener('input', function () { drawTerms(this.value); });
    drawTerms('');
})();


// ////////////////  CV MAKE //////////
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    var cvSaveTimer = null;
  var cvLoaded = false;

  function persist() {
    if (!cvLoaded) return;

    clearTimeout(cvSaveTimer);

    cvSaveTimer = setTimeout(function () {
      fetch('/api/assistant/cv', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(S)
      }).then(function (response) {
        if (!response.ok) {
          throw new Error('Could not save CV.');
        }
      }).catch(function (error) {
        console.error('CV save failed:', error);
      });
    }, 600);
  }
  /* ============================================================ data */
  var EMPTY = {
    p: { name: '', street: '', city: '', email: '', phone: '', birth: '', birthplace: '' },
    edu: [{ from: '', to: '', what: '', detail: '' }], exp: [],
    skills: [{ name: '', level: 'Grundkenntnisse' }], langs: [{ name: 'Deutsch', level: '' }],
    interests: '', sig: false
  };



    var S = JSON.parse(JSON.stringify(EMPTY));


  var T = { company: '', role: '', field: '', text: '', eduReq: 0, loaded: '' };

  /* ============================================================ rows */
  var NEW = {
    edu: { from: '', to: '', what: '', detail: '' },
    exp: { from: '', to: '', org: '', role: '', tasks: '' },
    skills: { name: '', level: 'Grundkenntnisse' },
    langs: { name: '', level: '' }
  };
  var SK_LEVELS = ['Grundkenntnisse', 'Gute Kenntnisse', 'Sehr gute Kenntnisse'];
  var LG_LEVELS = ['Muttersprache', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1'];
  function inp(sec, i, k, val, type, ph, label) {
    return '<label>' + label + '<input type="' + (type || 'text') + '" data-s="' + sec + '" data-i="' + i + '" data-k="' + k + '" value="' + esc(val) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>';
  }

     function sel(sec, i, k, val, opts, label, blank) {
    return '<label>' + esc(label) + '<select data-s="' + esc(sec) + '" data-i="' + i + '" data-k="' + esc(k) + '">' + (blank ? '<option value="">' + esc(blank) + '</option>' : '') +
      opts.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
  }


  function rowHtml(sec, i, r) {
    var h = '<div class="row"><button type="button" class="x" data-del="' + sec + '" data-i="' + i + '" aria-label="Remove">&times;</button><div class="grid">';
    if (sec === 'edu') {
      h += inp(sec, i, 'from', r.from, 'month', '', 'From') + inp(sec, i, 'to', r.to, 'month', '', 'To (or expected)');
      h += '<div class="full">' + inp(sec, i, 'what', r.what, 'text', 'e.g. Realschule Musterstadt, Realschulabschluss', 'School and qualification') + '</div>';
      h += '<div class="full">' + inp(sec, i, 'detail', r.detail, 'text', 'e.g. Schwerpunkte: Mathematik, Informatik', 'Focus subjects or grade (optional)') + '</div>';
    } else if (sec === 'exp') {
      h += inp(sec, i, 'from', r.from, 'month', '', 'From') + inp(sec, i, 'to', r.to, 'month', '', 'To (empty = today)');
      h += inp(sec, i, 'org', r.org, 'text', 'e.g. Müller IT GmbH, Berlin', 'Company and city') + inp(sec, i, 'role', r.role, 'text', 'e.g. Schülerpraktikum', 'Position');
      h += '<div class="full"><label>Tasks (one per line)<textarea data-s="exp" data-i="' + i + '" data-k="tasks" rows="3">' + esc(r.tasks) + '</textarea></label></div>';
    } else if (sec === 'skills') {
      h += inp(sec, i, 'name', r.name, 'text', 'e.g. HTML und CSS', 'Skill') + sel(sec, i, 'level', r.level, SK_LEVELS, 'Level');
    } else {
      h += inp(sec, i, 'name', r.name, 'text', 'e.g. Englisch', 'Language') + sel(sec, i, 'level', r.level, LG_LEVELS, 'Level', 'Choose');
    }
    return h + '</div></div>';
  }
  function drawRows(sec) { $('rows-' + sec).innerHTML = S[sec].map(function (r, i) { return rowHtml(sec, i, r); }).join(''); }
  function drawAllRows() { ['edu', 'exp', 'skills', 'langs'].forEach(drawRows); }

  document.addEventListener('click', function (e) {
    var add = e.target.closest('[data-add]'), del = e.target.closest('[data-del]');
    if ((add || del) && !cvLoaded) return;
    if (add) { var s = add.getAttribute('data-add'); S[s].push(JSON.parse(JSON.stringify(NEW[s]))); drawRows(s); persist(); update(); }
    if (del) { var d = del.getAttribute('data-del'); S[d].splice(+del.getAttribute('data-i'), 1); drawRows(d); persist(); update(); }
  });
  function onField(e) {
    if (!cvLoaded) return;
    var el = e.target, s = el.getAttribute('data-s'); if (!s) return;
    var k = el.getAttribute('data-k');
    if (s === 'p') S.p[k] = el.value; else S[s][+el.getAttribute('data-i')][k] = el.value;
    persist(); update();
  }
  document.addEventListener('input', onField);
  document.addEventListener('change', onField);

  $('interests').addEventListener('input', function () {
  if (!cvLoaded) return;
  S.interests = this.value;
  persist();
  update();
});
  $('sig').addEventListener('change', function () { if (!cvLoaded) return; S.sig = this.checked; persist(); update(); });



      // Load the account's CV before populating the form.
  fetch('/api/assistant/cv', {
    credentials: 'same-origin'
  })
  .then(function (response) {
    if (!response.ok) {
      throw new Error('Could not load CV.');
    }
    return response.json();
  })
  .then(function (data) {
    if (data.cv && typeof data.cv === 'object') {
      S = Object.assign({}, S, data.cv);
      S.p = Object.assign({}, EMPTY.p, S.p || {});

      ['edu', 'exp', 'skills', 'langs'].forEach(function (key) {
        if (!Array.isArray(S[key])) {
          S[key] = JSON.parse(JSON.stringify(EMPTY[key]));
        }
      });

      if (typeof S.interests !== 'string') S.interests = '';
      if (typeof S.sig !== 'boolean') S.sig = false;
    }

    document.querySelectorAll('[data-s="p"]').forEach(function (el) {
      el.value = S.p[el.getAttribute('data-k')] || '';
    });

    $('interests').value = S.interests || '';
    $('sig').checked = !!S.sig;

    drawAllRows();
    cvLoaded = true;
    update();
  })
  .catch(function (error) {
    console.error('CV load failed:', error);
    $('t-status').textContent = 'Could not load your saved CV. Please refresh and try again.';
  });

  /* ============================================================ requirements */
  var TECH = [
    ['Java', /\bjava\b(?!\s*script)/i], ['JavaScript', /javascript/i], ['Python', /python/i], ['C++', /c\+\+/i], ['C#', /c#/i], ['PHP', /\bphp\b/i],
    ['SQL / Datenbanken', /\bsql\b|datenbank/i], ['HTML / CSS', /\bhtml\b|\bcss\b/i], ['Linux', /linux/i], ['Windows', /windows/i],
    ['Netzwerke', /netzwerk|networking|tcp\/ip/i], ['Server', /\bserver/i], ['Git', /\bgit\b/i], ['Cloud', /\bcloud\b|azure|\baws\b/i],
    ['IT-Sicherheit', /it-sicherheit|cyber|security/i], ['Microsoft Office', /\boffice\b|excel|powerpoint/i], ['Hardware', /hardware/i],
    ['Programmierung', /programmier|softwareentwicklung/i], ['Elektronik', /elektronik|elektrotechnik/i], ['Mathematik', /mathe(matik)?\b/i]
  ];
  var SOFT = [
    ['Teamfähigkeit', /teamf|teamarbeit|im team/i], ['Zuverlässigkeit', /zuverlässig/i], ['Lernbereitschaft', /lernbereit|lernfreude|neugier/i],
    ['Kommunikationsfähigkeit', /kommunikation/i], ['Engagement', /engagement|einsatzbereit|eigeninitiative/i], ['Sorgfalt', /sorgfalt|genauigkeit|gewissenhaft/i],
    ['Logisches Denken', /analytisch|logisch|problemlös/i], ['Selbstständigkeit', /selbstständig|selbständig|eigenverantwort/i],
    ['Flexibilität', /flexib/i], ['Kundenorientierung', /kunden(orient|service|kontakt)/i]
  ];
  var TYPICAL = {
    'Anwendungsentwicklung': [
      ['Basic programming experience', /python|java|c\+\+|c#|javascript|php|programmier|scratch/i,'Even a small school or hobby project counts. Name the language.']
      ['Logical thinking and maths', /mathe|logik|informatik/i, 'Mention maths or computer science as a focus subject if it fits.'],
      ['English for reading documentation', /englisch|english/i, 'Add English with your level.']],
    'Systemintegration': [
      ['Network and hardware basics', /netzwerk|hardware|router|pc/i, 'Mention what you have set up or repaired (home network, PC build).'],
      ['Windows or Linux basics', /windows|linux/i, 'List the systems you really use.'],
      ['Patience in troubleshooting', /fehler|problem|support/i, 'Describe one problem you solved.']],
    'IT-System-Elektroniker': [
      ['Technical understanding', /technik|elektro|physik/i, 'Mention physics, technology or an electronics hobby.'],
      ['Maths and physics', /mathe|physik/i, 'List them as focus subjects if your grades are good.']],
    'Daten- und Prozessanalyse': [
      ['Maths and statistics', /mathe|statistik/i, 'Mention maths as a strength.'],
      ['Spreadsheets or databases', /excel|sql|datenbank|tabellen/i, 'Add Excel or SQL if you use them.']],
    'Digitale Vernetzung': [
      ['Networks and connected devices', /netzwerk|iot|sensor|arduino|raspberry/i, 'Mention a project with Arduino, Raspberry Pi or a home network.'],
      ['Technical understanding', /technik|elektro|physik/i, 'Add physics or technology interests.']],
    'Digitalisierungsmanagement': [
      ['Communication and organisation', /kommunikation|organisation|projekt/i, 'Show it with a school project, club role or internship.'],
      ['Office programs', /office|excel|powerpoint/i, 'List the programs you use.']],
    'IT-Systemmanagement': [
      ['IT basics', /windows|linux|netzwerk|hardware|office/i, 'Name the systems and programs you know.'],
      ['Business interest and communication', /kommunikation|kunden|wirtschaft|verkauf/i, 'Show it with an internship or school subject.']]
  };
  var EDU_RANK = [[/fachhochschulreife/i, 3], [/abitur|hochschulreife/i, 4], [/realschul|mittlere reife|mittlerer (schul|bildung)/i, 2], [/hauptschul|berufsbildungsreife|volksschul/i, 1]];
  var EDU_NAME = { 1: 'Hauptschulabschluss', 2: 'Realschulabschluss', 3: 'Fachhochschulreife', 4: 'Abitur' };
  var LVL_RANK = { 'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6, 'Muttersprache': 7 };

  function eduRanks(text) { var out = []; EDU_RANK.forEach(function (r) { if (r[0].test(text || '')) out.push(r[1]); }); return out; }
  function detectField(text) {
    var t = (text || '').toLowerCase();
    if (/anwendung/.test(t)) return 'Anwendungsentwicklung'; if (/systemintegr/.test(t)) return 'Systemintegration';
    if (/elektronik/.test(t)) return 'IT-System-Elektroniker'; if (/daten|prozess/.test(t)) return 'Daten- und Prozessanalyse';
    if (/vernetz/.test(t)) return 'Digitale Vernetzung'; if (/digitalisierung/.test(t)) return 'Digitalisierungsmanagement';
    if (/kaufm|kauffrau|systemmanagement/.test(t)) return 'IT-Systemmanagement'; return '';
  }
  function cvText() {
    var a = [S.interests];
    S.edu.forEach(function (r) { a.push(r.what, r.detail); });
    S.exp.forEach(function (r) { a.push(r.org, r.role, r.tasks); });
    S.skills.forEach(function (r) { a.push(r.name); });
    S.langs.forEach(function (r) { a.push(r.name, r.level); });
    return a.join('\n');
  }
  function userEduRank() { var m = 0; S.edu.forEach(function (r) { eduRanks(r.what).forEach(function (x) { if (x > m) m = x; }); }); return m; }
  function langLevel(re) { var best = 0; S.langs.forEach(function (l) { if (re.test(l.name || '') && l.level) best = Math.max(best, LVL_RANK[l.level] || 0); }); return best; }

  function analyse() {
    var text = T.text || '', cv = cvText(), items = [], m;

    // education: from the job data, otherwise from the ad text (the lowest level mentioned)
    var req = T.eduReq || (function () { var r = eduRanks(text); return r.length ? Math.min.apply(null, r) : 0; })();
    if (req) { var ur = userEduRank(); items.push({ cat: 'edu', label: 'School qualification: ' + EDU_NAME[req] + ' or higher', has: ur >= req ? true : false, tip: ur ? 'Your highest listed qualification is lower than the ad asks for. Check whether the ad allows exceptions.' : 'Add your school qualification under "School education".' }); }

    // German level
    m = /deutsch\w*[^.\n]{0,60}?\b([abc][12])\b/i.exec(text) || /\b([abc][12])\b[^.\n]{0,40}deutsch/i.exec(text);
    if (m) { var need = LVL_RANK[m[1].toUpperCase()]; items.push({ cat: 'lang', label: 'German level ' + m[1].toUpperCase(), has: langLevel(/deutsch|german/i) >= need, tip: 'Add Deutsch with your level under "Languages".' }); }
    else if (/(gute|sehr gute|fließende?)\s+deutsch/i.test(text)) items.push({ cat: 'lang', label: 'Good German (usually B2 or higher)', has: langLevel(/deutsch|german/i) >= 4, tip: 'Add Deutsch with your level under "Languages".' });
    if (/englisch/i.test(text)) items.push({ cat: 'lang', label: 'English', has: langLevel(/englisch|english/i) > 0, tip: 'Add Englisch with your level under "Languages".' });

    TECH.forEach(function (t) { if (t[1].test(text)) items.push({ cat: 'tech', label: t[0], rx: t[1], has: t[1].test(cv), tip: 'Not in your CV. Add it only if you can use it at least at a basic level. Otherwise learn the basics first.' }); });
    SOFT.forEach(function (t) { if (t[1].test(text)) items.push({ cat: 'soft', label: t[0], rx: t[1], has: false, tip: 'Show it with an example (school project, club, internship) instead of only writing the word.' }); });
    return items;
  }

  function renderRec() {
    var box = $('rec'), items = analyse(), field = T.field, typ = TYPICAL[field] || [], cv = cvText(), h = '';

    var basics = [];
    if (!S.p.name.trim()) basics.push('your name'); if (!S.p.email.trim()) basics.push('your email'); if (!S.edu.some(function (r) { return r.what.trim(); })) basics.push('your school');
    if (basics.length) h += '<p class="note rec-missing-note">Still missing in your CV: ' + basics.join(', ') + '.</p>';

    if (!items.length && !typ.length) {
      box.innerHTML = h + '<p class="empty">Choose a saved job or paste the ad text to see what the company asks for.</p>';
      return;
    }
    if (items.length) {
      var covered = items.filter(function (i) { return i.has; }).length, hard = items.filter(function (i) { return i.cat !== 'soft'; });
      var hardOk = hard.filter(function (i) { return i.has; }).length;
      h += '<p class="score"><b>' + esc(T.company || 'This company') + '</b>: ' + hardOk + ' of ' + hard.length + ' concrete requirements are covered by your CV' + (items.length > hard.length ? ' (plus ' + (items.length - hard.length) + ' personal qualities)' : '') + '.</p>';
      h += '<div class="bar"><i class="rec-progress-fill"></i></div>';
      h += '<div class="sub">Named in the ad</div><ul class="req">' + items.map(function (i) {
        var cls = i.has ? 'yes' : (i.cat === 'soft' ? 'soft' : 'no'), txt = i.has ? 'In your CV' : (i.cat === 'soft' ? 'Show it' : 'Missing');
        return '<li><span class="tag ' + cls + '">' + txt + '</span><span>' + esc(i.label) + (i.has ? '' : '<small>' + esc(i.tip) + '</small>') + '</span></li>';
      }).join('') + '</ul>';
    }
    if (typ.length) {
      h += '<div class="sub">Typical for ' + esc(field) + ' <span class="rec-typical-note">(general advice, not stated by this company)</span></div><ul class="req">' + typ.map(function (t) {
        var has = t[1].test(cv);
        return '<li><span class="tag ' + (has ? 'yes' : 'soft') + '">' + (has ? 'In your CV' : 'Consider') + '</span><span>' + esc(t[0]) + (has ? '' : '<small>' + esc(t[2]) + '</small>') + '</span></li>';
      }).join('') + '</ul>';
    }
    h += '<p class="note">These hints compare words in the ad with words in your CV. They are not a guarantee. Never add a skill you do not have.</p>';
    box.innerHTML = h;
    var recProgress = box.querySelector('.rec-progress-fill');
    if (recProgress) {
      recProgress.style.width = (hard.length ? Math.round(hardOk / hard.length * 100) : 0) + '%';
    }
  }

  /* ============================================================ CV sheet */
  function fm(m) { var x = /^(\d{4})-(\d{2})/.exec(m || ''); return x ? x[2] + '/' + x[1] : ''; }
  function period(a, b) { var f = fm(a), t = fm(b); if (!f && !t) return ''; return f ? f + ' – ' + (t || 'heute') : t; }
  function deDate(iso) { var x = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return x ? x[3] + '.' + x[2] + '.' + x[1] : ''; }

  function sections() {
    var out = [], P = S.p, items = analyse();
    function relevant(name) { return items.some(function (i) { return i.rx && i.rx.test(name); }); }

    var pd = [];
    if (P.street || P.city) pd.push({ w: 'Adresse', l: [P.street, P.city].filter(Boolean) });
    if (P.phone) pd.push({ w: 'Telefon', l: [P.phone] });
    if (P.email) pd.push({ w: 'E-Mail', l: [P.email] });
    if (P.birth || P.birthplace) pd.push({ w: 'Geboren', l: [[deDate(P.birth), P.birthplace].filter(Boolean).join(' in ')] });
    if (pd.length) out.push({ t: 'Persönliche Daten', rows: pd });

    var edu = S.edu.filter(function (r) { return r.what.trim(); }).map(function (r) { return { w: period(r.from, r.to), l: [{ b: r.what }, r.detail].filter(function (x) { return x && (x.b || typeof x === 'string'); }) }; });
    if (edu.length) out.push({ t: 'Schulbildung', rows: edu });

    var exp = S.exp.filter(function (r) { return r.org.trim() || r.role.trim(); }).map(function (r) {
      var l = [{ b: [r.role, r.org].filter(Boolean).join(', ') }];
      r.tasks.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { l.push({ t: x }); });
      return { w: period(r.from, r.to), l: l };
    });
    if (exp.length) out.push({ t: 'Praktika und Berufserfahrung', rows: exp });

    var sk = S.skills.filter(function (r) { return r.name.trim(); }).map(function (r, i) { return { r: r, i: i, rel: relevant(r.name) }; });
    sk.sort(function (a, b) { return (b.rel - a.rel) || (a.i - b.i); });  // skills the company asks for come first
    if (sk.length) out.push({ t: 'IT-Kenntnisse', rows: sk.map(function (x) { return { w: x.r.name, l: [x.r.level] }; }) });

    var lg = S.langs.filter(function (r) { return r.name.trim(); }).map(function (r) { return { w: r.name, l: [r.level === 'Muttersprache' ? 'Muttersprache' : (r.level ? 'Niveau ' + r.level : '')] }; });
    if (lg.length) out.push({ t: 'Sprachen', rows: lg });

    if (S.interests.trim()) out.push({ t: 'Interessen', rows: [{ w: '', l: [S.interests.trim()] }] });
    return out;
  }

  function footer() {
    var place = (S.p.city || '').replace(/^\d{4,5}\s*/, '').trim(), d = new Date();
    var date = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear();
    return (place ? place + ', ' : '') + date;
  }

  function renderPaper() {
    var secs = sections(), P = S.p, h = '';
    var contact = [P.email, P.phone].filter(Boolean).join('  ·  ');
    h += '<h3>' + (P.name.trim() ? esc(P.name) : '<span class="blank">Ihr Name</span>') + '</h3>';
    h += '<div class="contact">Lebenslauf' + (contact ? '  ·  ' + esc(contact) : '') + '</div>';
    if (!secs.length) h += '<p class="blank">Fill in your details on the left. Your CV appears here.</p>';
    secs.forEach(function (s) {
      h += '<div class="sec"><h4>' + esc(s.t) + '</h4>' + s.rows.map(function (r) {
        return '<div class="r"><div class="w">' + esc(r.w) + '</div><div class="l">' + r.l.map(function (x) {
          if (typeof x === 'string') return '<div>' + esc(x) + '</div>';
          return x.b !== undefined ? '<div class="b">' + esc(x.b) + '</div>' : '<div class="t">&ndash; ' + esc(x.t) + '</div>';
        }).join('') + '</div></div>';
      }).join('') + '</div>';
    });
    if (secs.length) {
      h += '<div class="foot">' + esc(footer()) + '</div>';
      if (S.sig) h += '<div class="sign">Unterschrift</div>';
    }
    $('paper').innerHTML = h;
  }

  function toText() {
    var L = [S.p.name || 'Ihr Name', 'Lebenslauf', ''];
    sections().forEach(function (s) {
      L.push(s.t.toUpperCase());
      s.rows.forEach(function (r) {
        var lines = r.l.map(function (x) { return typeof x === 'string' ? x : (x.b !== undefined ? x.b : '- ' + x.t); });
        L.push((r.w ? r.w + ': ' : '') + lines[0]); lines.slice(1).forEach(function (x) { L.push('    ' + x); });
      });
      L.push('');
    });
    L.push(footer()); return L.join('\n');
  }

  function update() { renderRec(); renderPaper(); }

  /* ============================================================ target company */
  var jobs = [];
  function stripHtml(s) { var d = new DOMParser().parseFromString(String(s || ''), 'text/html'); return (d.body.textContent || '').replace(/\s+\n/g, '\n').trim(); }
  function fillPicker() {
    var sel = $('t-pick'); sel.innerHTML = '<option value="">Enter manually</option>';
    ['Saved jobs', 'Your applications'].forEach(function (g) {
      var list = jobs.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return o.x.group === g; });
      if (!list.length) return;
      var og = document.createElement('optgroup'); og.label = g;
      list.forEach(function (o) { var op = document.createElement('option'); op.value = o.i; op.textContent = (o.x.company || '?') + ' - ' + (o.x.role || '?'); og.appendChild(op); });
      sel.appendChild(og);
    });
  }


  function setTarget() {
  T.company = $('t-company').value.trim();
  T.role = $('t-role').value.trim();
  T.text = $('t-text').value;
  T.field = detectField(T.role);
  update();
}

  ['t-company', 't-role', 't-text'].forEach(function (id) { $(id).addEventListener('input', function () { if (id === 't-role') T.field = detectField(this.value) || T.field; setTarget(); }); });

  $('t-pick').addEventListener('change', function () {
    var j = jobs[this.value]; if (!j) { return; }
    $('t-company').value = j.company || ''; $('t-role').value = j.role || ''; $('t-text').value = '';
    T.field = detectField((j.field || '') + ' ' + (j.role || '')); T.eduReq = 0; T.text = ''; T.company = j.company || ''; T.role = j.role || '';
    $('t-status').textContent = '';
    update();
    if (j.ref) {
      $('t-status').textContent = 'Loading the job listing...';
      fetch('/api/jobs/' + encodeURIComponent(j.ref)).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (job) {
        var text = stripHtml(job.stellenangebotsBeschreibung || job.description || job.beschreibung || '');
        var edu = job.geforderterBildungsabschluss && job.geforderterBildungsabschluss !== 'NICHT_RELEVANT' ? job.geforderterBildungsabschluss : (job.education || '');
        var r = eduRanks(String(edu).replace(/_/g, ' ')); T.eduReq = r.length ? Math.min.apply(null, r) : 0;
        if (/mittler/i.test(edu) && !T.eduReq) T.eduReq = 2;
        T.text = text; $('t-text').value = text;
        T.field = detectField((job.ausbildungsart || '') + ' ' + (job.stellenangebotsTitel || job.title || '') + ' ' + (j.field || '') + ' ' + j.role) || T.field;
        $('t-status').textContent = text ? 'Requirements read from the job listing. You can edit the text.' : 'The listing has no description. Paste the ad text above to see its requirements.';
        update();
      }).catch(function () { $('t-status').textContent = 'Could not load the listing. Paste the ad text above instead.'; update(); });
    } else {
      $('t-status').textContent = 'No listing attached to this entry. Paste the ad text above to see its requirements.';
    }
  });

  fetch('/api/saved-jobs')
    .then(function (r) {
        if (!r.ok) throw new Error('Could not load saved jobs.');
        return r.json();
    })
    .then(function (data) {
        var sj = Array.isArray(data.savedJobs) ? data.savedJobs : [];

        sj.forEach(function (j) {
            var ref = j.referenceNumber || j.refnr || j.id;

            if (j.company || j.title) {
                jobs.push({
                    group: 'Saved jobs',
                    company: j.company,
                    role: j.title || j.role,
                    field: j.field,
                    ref: ref
                });
            }
        });

        fillPicker();
    })
    .catch(function (e) {
        console.error('CV checklist saved jobs error:', e);
    });
  fillPicker();
  fetch('/api/applications').then(function (r) { return r.ok ? r.json() : []; }).then(function (d) {
    (Array.isArray(d) ? d : []).forEach(function (a) { if (a.company) jobs.push({ group: 'Your applications', company: a.company, role: a.role }); });
    fillPicker();
  }).catch(function () {});

  /* ============================================================ output */


$('cv-btn-print').addEventListener('click', function () {
  document.body.classList.add('cv-print-mode');
  window.print();
});

window.addEventListener('afterprint', function () {
  document.body.classList.remove('cv-print-mode');
});

$('cv-btn-copy').addEventListener('click', function () {
  var b = this;
  var t = toText();

  function copied() {
    b.textContent = 'Copied';

    setTimeout(function () {
      b.textContent = 'Copy as text';
    }, 1500);
  }

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(t)
      .then(copied)
      .catch(function () {
        fallbackCopy(t, copied);
      });
  } else {
    fallbackCopy(t, copied);
  }
});

function fallbackCopy(text, callback) {
  var ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();

  try {
    if (document.execCommand('copy')) {
      callback();
    }
  } finally {
    ta.remove();
  }
}

update();
})();


// ///////////


document.querySelectorAll('.tab').forEach(function (button) {
  button.addEventListener('click', function () {
    var target = 'tab-' + this.dataset.tab;

    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.classList.remove('active');
      tab.setAttribute('aria-selected', 'false');
    });

    document.querySelectorAll('.wrap > section').forEach(function (section) {
      section.hidden = true;
    });

    this.classList.add('active');
    this.setAttribute('aria-selected', 'true');

    var selectedSection = document.getElementById(target);

    if (selectedSection) {
      selectedSection.hidden = false;
    }
  });
});