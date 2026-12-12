/* SizeMyPDF - find dates, amounts, email addresses and invoice numbers.

   This is pattern matching, not reading comprehension, and the page says so.
   pdf.js gives back the text of each page as positioned fragments; those are
   put back together into lines (a fragment that starts lower down begins a
   new line, a visible gap becomes a space), and each line is searched with a
   handful of careful patterns:

     dates     2026-03-14, 14/03/2026, 14.03.26, 14 March 2026, March 14, 2026
     amounts   a figure next to a currency (Rs 1,180.00, $45, 1 200 EUR is not
               matched), or next to a label such as Total, GST or Amount due
     emails    the usual name@domain.tld shape
     numbers   whatever follows Invoice No, Order ID, Ref, PO, Receipt # and
               similar labels, if it contains a digit

   Each pattern only looks inside one line, so a label on one line and a
   number on the next are not joined into something that was never written.
   Numeric dates such as 03/04/2026 are ambiguous; the visitor says which way
   round their documents write them, and dates that can only be read one way
   (31/12/2026) are read that way whatever the setting.

   Nothing is uploaded. The CSV is built in the page. */
(function (root) {
  'use strict';

  /* ---------------- pure part: also loaded by the tests in Node ---------------- */

  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8,
                 sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  var MON = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|' +
            'Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';

  /* Fragments -> lines. items are pdf.js textContent items. */
  function toLines(items) {
    var lines = [], cur = '', lastY = null, lastEnd = null, lastH = 0;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (typeof it.str !== 'string') continue;
      var t = it.transform || [1, 0, 0, 1, 0, 0];
      var x = t[4], y = t[5];
      var h = Math.abs(t[3]) || Math.abs(t[0]) || 10;
      if (it.str.length) {
        if (lastY !== null && Math.abs(y - lastY) > Math.max(h, lastH) * 0.5) {
          lines.push(cur); cur = '';
        } else if (cur && lastEnd !== null) {
          var gap = x - lastEnd;
          if (gap > h * 0.15 && !/\s$/.test(cur) && !/^\s/.test(it.str)) cur += ' ';
        }
        cur += it.str;
        lastY = y; lastH = h;
        lastEnd = x + (it.width || 0);
      }
      if (it.hasEOL) { lines.push(cur); cur = ''; lastY = null; lastEnd = null; }
    }
    if (cur) lines.push(cur);
    return lines.map(function (l) { return l.replace(/\s+/g, ' ').trim(); })
                .filter(function (l) { return l.length; });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function realDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) return null;          // 30 February
    return y + '-' + pad(m) + '-' + pad(d);
  }
  function fullYear(s) {
    var y = +s;
    if (s.length === 2) y += y <= 69 ? 2000 : 1900;
    return y;
  }

  /* Each finder returns [{index, length, value, norm, extra}] for one line. */
  function findDates(line, dayFirst) {
    var out = [], m, re;
    // year first: 2026-03-14 or 2026/03/14
    re = /(^|[^\d.\/\-])(\d{4})([\-\/.])(\d{1,2})\3(\d{1,2})(?![\d\/\-]|\.\d)/g;
    while ((m = re.exec(line))) {
      var iso = realDate(+m[2], +m[4], +m[5]);
      if (iso) out.push({ index: m.index + m[1].length, value: m[0].slice(m[1].length), norm: iso });
    }
    // day/month/year, either order
    re = /(^|[^\d.\/\-])(\d{1,2})([\-\/.])(\d{1,2})\3(\d{4}|\d{2})(?![\d\/\-]|\.\d)/g;
    while ((m = re.exec(line))) {
      var a = +m[2], b = +m[4], y = fullYear(m[5]), d, mo;
      if (m[3] === '.' && m[5].length === 2) continue;      // 1.2.26 reads as a version
      if (a > 12 && b <= 12) { d = a; mo = b; }
      else if (b > 12 && a <= 12) { d = b; mo = a; }
      else if (dayFirst) { d = a; mo = b; } else { d = b; mo = a; }
      var iso2 = realDate(y, mo, d);
      if (iso2) out.push({ index: m.index + m[1].length, value: m[0].slice(m[1].length), norm: iso2 });
    }
    // 14 March 2026, 14-Mar-2026, 14th Mar, 2026
    re = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-]*' + MON + '\\.?[\\s,\\-]*(\\d{4})\\b', 'gi');
    while ((m = re.exec(line))) {
      var iso3 = realDate(+m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
      if (iso3) out.push({ index: m.index, value: m[0], norm: iso3 });
    }
    // March 14, 2026
    re = new RegExp('\\b' + MON + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b', 'gi');
    while ((m = re.exec(line))) {
      var iso4 = realDate(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
      if (iso4) out.push({ index: m.index, value: m[0], norm: iso4 });
    }
    return out;
  }

  var NUM = '((?:\\d{1,3}(?:,\\d{2,3})+|\\d+)(?:\\.\\d{1,2})?)';
  var CUR_BEFORE = '(₹|Rs\\.?|INR|US\\$|\\$|USD|€|EUR|£|GBP)';
  var CODE = { '₹': 'INR', 'rs': 'INR', 'rs.': 'INR', 'inr': 'INR', 'rupees': 'INR',
               '$': 'USD', 'us$': 'USD', 'usd': 'USD', '€': 'EUR', 'eur': 'EUR',
               '£': 'GBP', 'gbp': 'GBP' };
  var LABEL = '\\b(Grand\\s+total|Sub-?\\s?total|Total(?:\\s+amount)?|Amount(?:\\s+(?:due|payable|paid))?|' +
              'Balance(?:\\s+due)?|Net\\s+(?:amount|payable)|Tax|GST|CGST|SGST|IGST|VAT|Discount)\\b';
  // a label just before a figure: "Grand Total ₹11,800.00", "GST 18% ₹1,800.00", "Total (Rs):"
  var LABEL_BEFORE = new RegExp(LABEL + '(?:\\s*\\([^\\d)]{0,6}\\))?(?:\\s*\\d{1,2}(?:\\.\\d+)?\\s?%)?[\\s:=\\-]*$', 'i');

  function cleanNum(s) { return s.replace(/,/g, ''); }

  function findAmounts(line) {
    var out = [], taken = [], m, re;
    // a figure inside a date ("Due 13 April 2026") is not an amount
    findDates(line, true).forEach(function (d) { taken.push([d.index, d.index + d.value.length]); });
    function overlaps(a, b) {
      for (var i = 0; i < taken.length; i++) if (a < taken[i][1] && b > taken[i][0]) return true;
      return false;
    }
    function add(idx, text, num, code, label) {
      if (overlaps(idx, idx + text.length)) return;
      taken.push([idx, idx + text.length]);
      out.push({ index: idx, value: text, norm: cleanNum(num), extra: code || '', label: (label || '').replace(/\s+/g, ' ') });
    }
    re = new RegExp(CUR_BEFORE + '\\s?' + NUM + '(?![\\d%])', 'gi');
    while ((m = re.exec(line))) {
      if (/^rs/i.test(m[1]) && m.index > 0 && /[A-Za-z]/.test(line[m.index - 1])) continue; // "hrs 12"
      var lb = line.slice(Math.max(0, m.index - 40), m.index).match(LABEL_BEFORE);
      add(m.index, m[0], m[2], CODE[m[1].toLowerCase()], lb ? lb[1] : '');
    }
    re = new RegExp('(^|[^\\d.,])' + NUM + '\\s?(INR|USD|EUR|GBP|Rs\\.?|rupees)\\b', 'gi');
    while ((m = re.exec(line))) {
      var i0 = m.index + m[1].length;
      var lb2 = line.slice(Math.max(0, i0 - 40), i0).match(LABEL_BEFORE);
      add(i0, m[0].slice(m[1].length), m[2], CODE[m[3].toLowerCase()], lb2 ? lb2[1] : '');
    }
    // a label, a few characters that are not digits (a colon, "(Rs)"), then a figure
    re = new RegExp(LABEL + '([^\\d\\n]{0,14}?)' + NUM + '(?![\\d%A-Za-z\\/\\-]|\\.\\d)', 'gi');
    while ((m = re.exec(line))) {
      var between = m[2];
      if (/%/.test(between)) continue;
      var numStart = m.index + m[1].length + between.length;
      if (overlaps(numStart, numStart + m[3].length)) continue;
      var cur = (between.match(/₹|Rs\.?|INR|US\$|\$|USD|€|EUR|£|GBP/i) || [])[0];
      add(numStart, m[3], m[3], cur ? CODE[cur.toLowerCase()] : '', m[1].replace(/\s+/g, ' '));
    }
    return out;
  }

  function findEmails(line) {
    var out = [], m, re = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}/g;
    while ((m = re.exec(line))) out.push({ index: m.index, value: m[0], norm: m[0].toLowerCase() });
    return out;
  }

  var REF_LABEL = '\\b(Invoice|Inv\\.?|Bill|Receipt|Order|Purchase\\s+order|P\\.?O\\.?|Reference|Ref\\.?|' +
                  'Quotation|Quote|Credit\\s+note|Challan|Tracking|AWB|Booking|Transaction|Txn)';
  function findRefs(line) {
    var out = [], m;
    var re = new RegExp(REF_LABEL + '\\s*(No\\.?|Number|Num\\.?|#|ID|Code)?\\s*[:#.\\-]?\\s*' +
                        '([A-Z0-9][A-Z0-9\\-\\/_.]{0,30}[A-Z0-9]|\\d)(?![A-Za-z0-9])', 'gi');
    while ((m = re.exec(line))) {
      var v = m[3];
      if (!/\d/.test(v)) continue;
      // "Invoice 14/03/2026" is a date, not a number
      if (findDates(v, true).length && findDates(v, true)[0].value === v) continue;
      // a bare label word with no "No/#/ID" must be followed by something code-like, not "Bill 12 Main St"
      if (!m[2] && !/[:#]/.test(line.slice(m.index + m[1].length, m.index + m[0].length - v.length)) &&
          !/[A-Z].*\d|\d.*[A-Z]|[\-\/]/i.test(v)) continue;
      out.push({ index: m.index + m[0].length - v.length, value: v, norm: v.toUpperCase(),
                 label: m[1].replace(/\s+/g, ' ') });
    }
    return out;
  }

  var TYPES = {
    date:   { name: 'Date', fn: findDates },
    amount: { name: 'Amount', fn: findAmounts },
    email:  { name: 'Email', fn: findEmails },
    ref:    { name: 'Invoice or reference no.', fn: findRefs }
  };

  /* pages: [[line, line, ...], ...]. Returns rows grouped by type + normalised value. */
  function scan(pages, opts) {
    var want = opts.types, dayFirst = opts.dayFirst !== false;
    var map = {}, rows = [];
    pages.forEach(function (lines, p) {
      lines.forEach(function (line) {
        want.forEach(function (type) {
          var hits = type === 'date' ? findDates(line, dayFirst) : TYPES[type].fn(line);
          hits.forEach(function (h) {
            var key = type + '|' + h.norm + '|' + (h.extra || '');
            var row = map[key];
            if (!row) {
              var s = Math.max(0, h.index - 40), e = Math.min(line.length, h.index + h.value.length + 40);
              row = map[key] = {
                type: type, typeName: TYPES[type].name, value: h.value, norm: h.norm,
                currency: h.extra || '', label: h.label || '', pages: [], count: 0,
                context: (s > 0 ? '…' : '') + line.slice(s, e).trim() + (e < line.length ? '…' : ''),
                order: rows.length
              };
              rows.push(row);
            }
            row.count++;
            if (row.pages.indexOf(p + 1) < 0) row.pages.push(p + 1);
          });
        });
      });
    });
    var rank = { date: 0, amount: 1, ref: 2, email: 3 };
    rows.sort(function (a, b) { return rank[a.type] - rank[b.type] || a.order - b.order; });
    return rows;
  }

  /* RFC 4180 CSV. A cell that starts with = + - @ is prefixed with ' so a
     spreadsheet shows it as text instead of running it as a formula. */
  function csvCell(v) {
    v = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    if (/[",\r\n]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
    return v;
  }
  function toCSV(rows) {
    var head = ['Type', 'As written', 'Standard form', 'Currency', 'Label', 'Pages', 'Times found', 'Context'];
    var lines = [head.map(csvCell).join(',')];
    rows.forEach(function (r) {
      lines.push([r.typeName, r.value, r.norm, r.currency, r.label, r.pages.join(' '), r.count, r.context]
        .map(csvCell).join(','));
    });
    return '﻿' + lines.join('\r\n') + '\r\n';     // BOM so Excel reads ₹ and accents
  }

  var api = { toLines: toLines, scan: scan, toCSV: toCSV,
              findDates: findDates, findAmounts: findAmounts, findEmails: findEmails, findRefs: findRefs };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.FindData = api;

  /* ---------------- page part ---------------- */

  var $ = function (s) { return document.querySelector(s); };
  var statusEl = $('#status'), controls = $('#controls'), drop = $('#drop'), file = $('#file'),
      info = $('#info'), out = $('#out'), csvBtn = $('#csv'), summary = $('#summary');
  var doc = null, rows = [];

  function say(t) { statusEl.textContent = t; }
  function fmt(b) {
    if (b < 1000) return b + ' B';
    if (b < 1000000) return (b / 1000).toFixed(0) + ' KB';
    return (b / 1000000).toFixed(2) + ' MB';
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
  drop.addEventListener('drop', function (e) {
    e.preventDefault(); drop.classList.remove('over');
    if (e.dataTransfer.files.length) accept(e.dataTransfer.files[0]);
  });
  file.addEventListener('change', function () { if (file.files.length) accept(file.files[0]); });

  function accept(f) {
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) {
      say('That does not look like a PDF file.'); return;
    }
    say('Reading ' + f.name + '…');
    controls.classList.remove('on');
    f.arrayBuffer().then(function (ab) {
      return PDFThumbs.ensure().then(function () {
        return pdfjsLib.getDocument({ data: ab }).promise;
      });
    }).then(function (pdf) {
      var pages = [], chars = 0, chain = Promise.resolve();
      for (var i = 1; i <= pdf.numPages; i++) {
        (function (n) {
          chain = chain.then(function () {
            say('Reading page ' + n + ' of ' + pdf.numPages + '…');
            return pdf.getPage(n).then(function (p) { return p.getTextContent(); })
              .then(function (tc) {
                var lines = toLines(tc.items);
                lines.forEach(function (l) { chars += l.length; });
                pages[n - 1] = lines;
              });
          });
        })(i);
      }
      return chain.then(function () {
        doc = { name: f.name, pages: pages, chars: chars };
        drop.querySelector('strong').textContent = f.name;
        drop.querySelector('small').textContent = pages.length + (pages.length === 1 ? ' page, ' : ' pages, ') +
          fmt(f.size) + ' — click to choose a different file';
        drop.classList.add('has');
        if (chars < 20 * pages.length) {
          info.innerHTML = 'This file has almost no text to search, which usually means it is a scan. ' +
            'Run it through <a href="ocr-pdf.html">OCR</a> first, then search the result.';
        } else {
          info.textContent = pages.length + (pages.length === 1 ? ' page' : ' pages') + ' of text read.';
        }
        controls.classList.add('on');
        run();
      });
    }).catch(function (err) {
      console.error(err);
      if (err && err.name === 'PasswordException') say('This PDF needs a password to open, so its text cannot be read.');
      else say('That file could not be read. It may be damaged, or not really a PDF.');
    });
  }

  function chosen() {
    return ['date', 'amount', 'ref', 'email'].filter(function (t) { return $('#t-' + t).checked; });
  }

  function run() {
    if (!doc) return;
    var types = chosen();
    if (!types.length) {
      rows = []; out.innerHTML = ''; summary.textContent = ''; csvBtn.disabled = true;
      say('Tick at least one kind of thing to find.'); return;
    }
    rows = scan(doc.pages, { types: types, dayFirst: $('#order').value === 'dmy' });
    csvBtn.disabled = !rows.length;
    if (!rows.length) {
      out.innerHTML = ''; summary.textContent = '';
      say(doc.chars < 20 * doc.pages.length ? 'Nothing found — there is no text layer to search.' :
          'Nothing of those kinds was found in this file.');
      return;
    }
    say('');
    var counts = {}, plural = { date: ['date', 'dates'], amount: ['amount', 'amounts'],
      ref: ['invoice or reference number', 'invoice or reference numbers'], email: ['email', 'emails'] };
    rows.forEach(function (r) { counts[r.type] = (counts[r.type] || 0) + 1; });
    summary.textContent = Object.keys(counts).map(function (k) {
      return counts[k] + ' ' + plural[k][counts[k] === 1 ? 0 : 1];
    }).join(' · ') + ' found';
    var html = '<table><thead><tr><th>Type</th><th>Found</th><th>Page</th><th class="ctx">Context</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var shown = r.value;
      var extra = '';
      if (r.type === 'date' && r.norm !== r.value) extra = r.norm;
      if (r.type === 'amount') extra = [r.label, r.currency].filter(Boolean).join(', ');
      if (r.type === 'ref') extra = r.label;
      html += '<tr><td>' + esc(r.typeName) + '</td><td><strong>' + esc(shown) + '</strong>' +
        (extra ? '<br><small>' + esc(extra) + '</small>' : '') +
        '<small class="ctx-m">' + esc(r.context) + '</small></td><td>' + esc(r.pages.join(', ')) +
        (r.count > r.pages.length ? '<br><small>' + r.count + ' times</small>' : '') +
        '</td><td class="ctx"><small>' + esc(r.context) + '</small></td></tr>';
    });
    out.innerHTML = html + '</tbody></table>';
  }

  ['t-date', 't-amount', 't-ref', 't-email', 'order'].forEach(function (id) {
    $('#' + id).addEventListener('change', run);
  });

  csvBtn.addEventListener('click', function () {
    if (!rows.length) return;
    var blob = new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = doc.name.replace(/\.pdf$/i, '') + '-found.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });
})(this);
