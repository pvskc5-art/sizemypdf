/* SizeMyPDF - presentation-only motion for the Target line design.
   Nothing here touches processing. It reads what the tools already show (the
   progress bar's aria-valuenow, the result text, the target field) and adds
   decoration marked aria-hidden. If anything is missing or does not parse,
   it does nothing; removing this file leaves every tool working as before. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- homepage hero: pause button (moving content must be pausable) ---- */
  var art = document.getElementById('heroArt');
  var pause = document.getElementById('heroPause');
  if (art && pause) {
    pause.addEventListener('click', function () {
      var on = art.classList.toggle('paused');
      pause.setAttribute('aria-pressed', on ? 'true' : 'false');
      pause.setAttribute('aria-label', on ? 'Play the animation' : 'Pause the animation');
    });
  }

  if (!('MutationObserver' in window)) return;

  /* ---- progress: a small page that shrinks with the real progress ---- */
  var bar = document.getElementById('bar');
  var status = document.getElementById('status');
  /* only where there is a size to fit under: the compressors */
  if (bar && status && status.parentNode && bar.nextElementSibling === status && document.getElementById('target')) {
    var row = document.createElement('div');
    row.className = 'squeeze-row';
    row.setAttribute('aria-hidden', 'true');
    row.innerHTML = '<span class="pg"></span><span class="tl"><span class="lbl"></span></span>';
    status.parentNode.insertBefore(row, status.nextSibling);
    var pg = row.firstChild, lbl = row.getElementsByTagName('span')[2];
    var sync = function () {
      var v = parseFloat(bar.getAttribute('aria-valuenow'));
      if (!isNaN(v)) pg.style.setProperty('--p', Math.max(0, Math.min(100, v)));
      var t = targetBytes();
      lbl.textContent = t > 0 ? sizeText(t) + ' limit' : '';
    };
    new MutationObserver(sync).observe(bar, { attributes: true, attributeFilter: ['aria-valuenow'] });
    sync();
  }

  /* ---- result: the percent saved, as a number and two bars ---- */
  var result = document.getElementById('result');
  var big = document.getElementById('rBig');
  var meta = document.getElementById('rMeta');
  if (!result || !big || !meta) return;

  var UNIT = { B: 1, KB: 1000, MB: 1000000 };
  function bytes(m) { return m ? parseFloat(m[1]) * UNIT[m[2]] : NaN; }
  function sizeRe(word) { return new RegExp(word + ' ([0-9]+(?:\\.[0-9]+)?) (B|KB|MB)\\b'); }

  function targetBytes() {
    var mode = document.getElementById('mode');
    if (mode && mode.value === 'lossless') return NaN;
    var field = document.getElementById('targetField');
    if (field && field.style.display === 'none') return NaN;
    var t = document.getElementById('target');
    if (!t) return NaN;
    return (parseInt(t.value, 10) || 200) * 1000;
  }

  function sizeText(b) { return b >= 1000000 ? (b / 1000000) + ' MB' : (b / 1000) + ' KB'; }

  function countUp(el, to) {
    if (reduce || !window.requestAnimationFrame) { el.textContent = '−' + to + '%'; return; }
    var start = null, dur = 700;
    function step(ts) {
      if (start === null) start = ts;
      var k = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      el.textContent = '−' + Math.round(to * e) + '%';
      if (k < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function clear() {
    var old = document.getElementById('rViz');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }

  function build() {
    clear();
    if (!result.classList.contains('on') || result.classList.contains('miss')) return;
    var text = meta.textContent || '';
    var was = bytes(text.match(sizeRe('^Was')));
    var now = bytes(text.match(sizeRe('now')));
    var pct = (big.textContent || '').match(/([0-9]+)% smaller/);
    if (!(was > 0) || !(now >= 0) || now >= was || !pct) return;
    var p = parseInt(pct[1], 10);
    var wasTxt = text.match(sizeRe('^Was')), nowTxt = text.match(sizeRe('now'));

    var viz = document.createElement('div');
    viz.className = 'rviz';
    viz.id = 'rViz';
    viz.setAttribute('aria-hidden', 'true');
    var t = targetBytes();
    var tl = (t > 0 && t < was) ? '<div class="tl" style="--t:' + (t / was).toFixed(4) + '"><span>' +
      sizeText(t) + ' limit</span></div>' : '';
    viz.innerHTML =
      '<div class="saved"><span class="n">−' + p + '%</span><span class="l">smaller</span></div>' +
      '<div class="bars">' +
        '<div class="b before"><span>Before</span><span class="tr"><i style="--w:1"></i></span><b></b></div>' +
        '<div class="b after"><span>After</span><span class="tr"><i style="--w:' + (now / was).toFixed(4) + '"></i></span><b></b></div>' +
        tl +
      '</div>';
    var bs = viz.getElementsByTagName('b');
    bs[0].textContent = wasTxt[1] + ' ' + wasTxt[2];
    bs[1].textContent = nowTxt[1] + ' ' + nowTxt[2];
    result.insertBefore(viz, result.firstChild);
    countUp(viz.querySelector('.n'), p);
  }

  new MutationObserver(function () {
    try { build(); } catch (e) { clear(); }
  }).observe(result, { attributes: true, attributeFilter: ['class'] });
})();
