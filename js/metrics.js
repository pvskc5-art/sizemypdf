/* SizeMyPDF - anonymous usage counters.

   The open question the site cannot answer today is what people actually ask
   for: which target sizes get typed, how often the target is missed, how long
   jobs take, and whether the worker path is being used. Cloudflare Web
   Analytics already covers traffic, device mix and referrers; this covers the
   product itself.

   What is recorded is deliberately narrow. Values are bucketed before they are
   stored, and nothing derived from the file is touched - no name, no bytes, no
   exact size. A bucket like "100-200 KB target, missed, 2-5 s" cannot identify
   a document or a person.

   ENDPOINT points at the first-party collector (/api/n, the Worker in
   worker/). Counters accumulate in localStorage and are sent batched, after a
   job has finished, never during one, so the network tab during compression
   stays as empty as the privacy claim says. Setting ENDPOINT to '' keeps
   everything on the device.

   Respects Do Not Track, and localStorage 'smp.metrics.off' = '1' opts out. */
window.Metrics = (function () {
  'use strict';

  var ENDPOINT = '/api/n';           // first-party collector, same origin
  var KEY = 'smp.metrics.v1';
  var MAX_EVENTS = 500;              // keep the stored blob small

  function allowed() {
    try {
      var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
      if (dnt === '1' || dnt === 'yes') return false;
      if (localStorage.getItem('smp.metrics.off') === '1') return false;
      return true;
    } catch (e) {
      return false;                  // storage blocked: record nothing
    }
  }

  /* Buckets, not values. The point is the shape of demand, and a bucket cannot
     be traced back to one document. */
  function kbBucket(kb) {
    if (!kb || kb < 0) return 'na';
    if (kb <= 20) return '0-20';
    if (kb <= 50) return '21-50';
    if (kb <= 100) return '51-100';
    if (kb <= 200) return '101-200';
    if (kb <= 500) return '201-500';
    if (kb <= 1024) return '501-1024';
    return '1024+';
  }

  function msBucket(ms) {
    if (ms == null) return 'na';
    if (ms < 1000) return '<1s';
    if (ms < 2000) return '1-2s';
    if (ms < 5000) return '2-5s';
    if (ms < 15000) return '5-15s';
    if (ms < 60000) return '15-60s';
    return '60s+';
  }

  function countBucket(n) {
    if (!n) return 'na';
    if (n === 1) return '1';
    if (n <= 5) return '2-5';
    if (n <= 20) return '6-20';
    return '20+';
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var s = raw ? JSON.parse(raw) : null;
            if (!s) return { started: Date.now(), counts: {}, n: 0, sent: {} };
            if (!s.sent) s.sent = {};     // upgrade state written before batching
            return s;
    } catch (e) {
      return { started: Date.now(), counts: {}, n: 0, sent: {} };
    }
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* One flat counter key per distinct outcome, so the stored object stays a
     few hundred bytes however many jobs are run. */
  function record(event, fields) {
    if (!allowed()) return;
    fields = fields || {};
    var parts = [event];
    Object.keys(fields).sort().forEach(function (k) {
      parts.push(k + '=' + fields[k]);
    });
    var key = parts.join('|');

    var state = load();
    state.counts[key] = (state.counts[key] || 0) + 1;
    state.n = (state.n || 0) + 1;
    if (Object.keys(state.counts).length > MAX_EVENTS) return;   // stop growing
    save(state);
    maybeSend(state);
  }

  /* The counters are cumulative, so what goes to the collector has to be the
     increment since the last beacon the browser accepted. Sending the totals
     instead - which is what this did first - re-sends a returning visitor's
     entire history on every page load, because the watermark started at zero
     each time the script was parsed. Summed server-side that is not a small
     error, it is a number with no meaning. The watermark therefore lives in
     storage next to the counters. */
  function maybeSend(state) {
    if (!ENDPOINT) return;                       // nothing configured: no network
    var sent = state.sent || {};
    var delta = {}, pending = 0;
    Object.keys(state.counts).forEach(function (k) {
      var d = state.counts[k] - (sent[k] || 0);
      if (d > 0) { delta[k] = d; pending += d; }
    });
    if (pending < 10) return;                    // batch, never per keystroke

    try {
      var blob = new Blob([JSON.stringify({ v: 1, counts: delta })],
                          { type: 'application/json' });
      // advance the watermark only once the browser has taken the payload, so
      // a refused beacon is retried with the next batch rather than lost
      if (navigator.sendBeacon(ENDPOINT, blob)) {
        var snap = {};
        Object.keys(state.counts).forEach(function (k) { snap[k] = state.counts[k]; });
        state.sent = snap;
        save(state);
      }
    } catch (e) {}
  }
  return {
    record: record,
    kb: kbBucket,
    ms: msBucket,
    count: countBucket,
    // for looking at your own numbers on your own device
    summary: function () { return load(); },
    clear: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
    enabled: allowed
  };
})();
