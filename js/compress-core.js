/* SizeMyPDF - the size-targeting compression engine, with no DOM dependencies.
   Extracted so the single-file page and the batch page share one implementation
   rather than keeping two copies that drift apart.

   window.PDFCompress.toTarget(bytes, targetBytes, onProgress)
     -> Promise<{ bytes: Uint8Array, keptText: boolean }>

   Tries a lossless repack first and only rasterises if that misses the target,
   because rasterising destroys the text layer and is frequently unnecessary. */
window.PDFCompress = (function () {
  'use strict';

  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'vendor/pdf.worker.min.js';

  /* The requestAnimationFrame shim that keeps rendering alive when the browser
     stops painting lives in pdfjs-raf.js, loaded before pdf.js. */

  var BASE_SCALE = 1.4;

  function noop() {}

  /* ---------- lossless ---------- */
  function repack(bytes) {
    return PDFLib.PDFDocument.load(bytes.slice(0), { ignoreEncryption: true })
      .then(function (doc) {
        doc.setTitle(''); doc.setAuthor(''); doc.setSubject('');
        doc.setKeywords([]); doc.setProducer(''); doc.setCreator('');
        return doc.save({ useObjectStreams: true });
      });
  }

  /* ---------- rasterising ---------- */
  function makeRenderer(bytes, onProgress) {
    var pdfDoc = null, baseCanvases = null, derived = {};

    function loadDoc() {
      if (pdfDoc) return Promise.resolve(pdfDoc);
      return pdfjsLib.getDocument({ data: bytes.slice(0) }).promise.then(function (d) {
        pdfDoc = d; return d;
      });
    }

    // Rasterising through pdf.js dominates the runtime, so it happens once at
    // the highest scale needed; lower scales are cheap canvas downscales.
    function renderBase() {
      if (baseCanvases) return Promise.resolve(baseCanvases);
      return loadDoc().then(function (doc) {
        var out = [], n = doc.numPages, chain = Promise.resolve();
        for (var i = 1; i <= n; i++) {
          (function (pageNo) {
            chain = chain.then(function () {
              return doc.getPage(pageNo).then(function (page) {
                var vp = page.getViewport({ scale: BASE_SCALE });
                var cap = 2600, k = Math.min(1, cap / Math.max(vp.width, vp.height));
                if (k < 1) vp = page.getViewport({ scale: BASE_SCALE * k });
                var c = document.createElement('canvas');
                c.width = Math.max(1, Math.floor(vp.width));
                c.height = Math.max(1, Math.floor(vp.height));
                var ctx = c.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, c.width, c.height);
                // the page's real size in points (rotation included), used when
                // the compressed PDF is assembled so it prints at the same size
                var pt = page.getViewport({ scale: 1 });
                c._ptW = pt.width; c._ptH = pt.height;
                return page.render({ canvasContext: ctx, viewport: vp }).promise
                  .then(function () { out.push(c); onProgress(60 / n); });
              });
            });
          })(i);
        }
        return chain.then(function () { baseCanvases = out; return out; });
      });
    }

    function canvasesAt(scale) {
      if (scale === BASE_SCALE) return renderBase();
      if (derived[scale]) return Promise.resolve(derived[scale]);
      return renderBase().then(function (base) {
        var k = scale / BASE_SCALE;
        derived[scale] = base.map(function (src) {
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(src.width * k));
          c.height = Math.max(1, Math.round(src.height * k));
          var ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(src, 0, 0, c.width, c.height);
          c._ptW = src._ptW; c._ptH = src._ptH;
          return c;
        });
        return derived[scale];
      });
    }

    // Release the canvases; a 30-page scan holds hundreds of MB otherwise, and
    // in batch that memory has to come back before the next file starts.
    function release() {
      function zero(c) { c.width = 0; c.height = 0; }
      if (baseCanvases) baseCanvases.forEach(zero);
      Object.keys(derived).forEach(function (k) { derived[k].forEach(zero); });
      baseCanvases = null; derived = {};
      if (pdfDoc && pdfDoc.destroy) { try { pdfDoc.destroy(); } catch (e) {} }
      pdfDoc = null;
    }

    return { canvasesAt: canvasesAt, dropScale: function (s) { delete derived[s]; }, release: release };
  }

  function toJpeg(canvas, q) {
    return new Promise(function (res) {
      if (canvas.toBlob) canvas.toBlob(function (b) { res(b); }, 'image/jpeg', q);
      else {
        var d = canvas.toDataURL('image/jpeg', q),
            bin = atob(d.split(',')[1]), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        res(new Blob([arr], { type: 'image/jpeg' }));
      }
    });
  }

  // Search on encoded JPEG totals; a real PDF is assembled only for the winner.
  function encodeAll(canvases, q) {
    var blobs = [], total = 0, chain = Promise.resolve();
    canvases.forEach(function (c) {
      chain = chain.then(function () {
        return toJpeg(c, q).then(function (b) { blobs.push(b); total += b.size; });
      });
    });
    return chain.then(function () { return { blobs: blobs, total: total }; });
  }

  function overhead(n) { return 1200 + 320 * n; }

  function assembleFrom(canvases, blobs) {
    return PDFLib.PDFDocument.create().then(function (out) {
      var chain = Promise.resolve();
      blobs.forEach(function (blob, i) {
        chain = chain.then(function () {
          return blob.arrayBuffer()
            .then(function (ab) { return out.embedJpg(ab); })
            .then(function (img) {
              // Keep the original page size in points and scale the image into
              // it. Using the pixel size as points made pages print larger.
              var c = canvases[i];
              var pw = c._ptW || c.width, ph = c._ptH || c.height;
              var p = out.addPage([pw, ph]);
              p.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
            });
        });
      });
      return chain.then(function () { return out.save({ useObjectStreams: true }); });
    });
  }

  function rasterToTarget(bytes, targetBytes, onProgress, onStage) {
    var r = makeRenderer(bytes, onProgress);
    var scales = [BASE_SCALE, 1.0, 0.75, 0.55, 0.4];
    var idx = 0, fallback = null;

    function tryScale() {
      if (idx >= scales.length) {
        return fallback
          ? assembleFrom(fallback.canvases, fallback.blobs)
          : Promise.resolve(null);
      }
      if (cancelled) throw new Error('cancelled');
      var s = scales[idx++];
      onStage('Testing quality at ' + Math.round(s * 100) + '% scale…');
      return r.canvasesAt(s).then(function (canvases) {
        var budget = targetBytes - overhead(canvases.length);
        /* Bisection on JPEG quality. Six steps narrow the window to about 1%
           of the quality range; four left it near 5%, which routinely spent a
           target of 200 KB on a 170 KB file that looked worse than it had to.
           Encoding is cheap next to rasterising - the pages are already
           rendered - so the extra probes cost far less than the quality. */
        var lo = 0.15, hi = 0.94, best = null, steps = 0;
        function step() {
          if (cancelled) throw new Error('cancelled');
          if (steps++ >= 6) return Promise.resolve(best);
          var q = (lo + hi) / 2;
          return encodeAll(canvases, q).then(function (enc) {
            onProgress(4);
            if (!fallback || enc.total < fallback.total) {
              fallback = { canvases: canvases, blobs: enc.blobs, total: enc.total };
            }
            if (enc.total <= budget) { best = enc; lo = q; } else { hi = q; }
            return step();
          });
        }
        return step().then(function (winner) {
          if (!winner) { r.dropScale(s); return tryScale(); }
          onStage('Building the PDF…');
          return assembleFrom(canvases, winner.blobs).then(function (out) {
            if (out.length > targetBytes && lo > 0.2) {
              return encodeAll(canvases, Math.max(0.15, lo - 0.12))
                .then(function (e2) { return assembleFrom(canvases, e2.blobs); });
            }
            return out;
          });
        });
      });
    }

    return tryScale().then(function (out) { r.release(); return out; },
                           function (e) { r.release(); throw e; });
  }

  /* ---------- public ---------- */

  /* Rasterising is not guaranteed to shrink anything. A five-page text
     document is a few kilobytes of glyph instructions; the same five pages as
     JPEGs are hundreds. When the target is out of reach we would otherwise
     hand back a file several times LARGER than the one we were given, while
     calling it "the smallest achievable" - so always fall back to whatever the
     lossless route managed. */
  function pickSmaller(original, repacked, rastered) {
    var lossless = (repacked && repacked.length < original.length)
      ? repacked : original;
    if (!rastered || rastered.length >= lossless.length) {
      return { bytes: lossless, keptText: true };
    }
    return { bytes: rastered, keptText: false };
  }

  function toTargetMain(bytes, targetBytes, onProgress, onStage) {
    onStage('Trying lossless first…');
    return repack(bytes).then(function (b) {
      if (b && b.length <= targetBytes) return { bytes: b, keptText: true };
      return rasterToTarget(bytes, targetBytes, onProgress, onStage)
        .then(function (r) { return pickSmaller(bytes, b, r); });
    }, function () {
      // repack failed outright; rasterising is the only route left
      return rasterToTarget(bytes, targetBytes, onProgress, onStage)
        .then(function (r) { return pickSmaller(bytes, null, r); });
    });
  }

  /* ---------- worker ----------

     The same algorithm lives in compress-worker.js and runs off the main
     thread, which keeps the page responsive and sidesteps animation-frame
     throttling entirely. Everything above stays as the fallback: not every
     browser has OffscreenCanvas.convertToBlob, and a worker that fails to
     start must not take the product down with it. */

  var canUseWorker = (function () {
    try {
      return typeof Worker !== 'undefined' &&
             typeof OffscreenCanvas !== 'undefined' &&
             typeof OffscreenCanvas.prototype.convertToBlob === 'function';
    } catch (e) { return false; }
  })();

  var worker = null, workerDead = false, seq = 0;
  var jobs = Object.create(null);

  // generous: this covers only postMessage plus the worker's first line
  var ACK_TIMEOUT = 8000;

  /* A long compression on a phone is minutes of nothing, and until now the
     only way out was closing the tab and losing the file with it. */
  var cancelled = false;
  function isCancelled() { return cancelled; }

  function getWorker() {
    if (workerDead) return null;
    if (worker) return worker;
    try {
      worker = new Worker('js/compress-worker.js?v=08c66c3a');
      worker.onmessage = function (e) {
        var d = e.data || {};
        var job = jobs[d.id];
        if (!job) return;
        if (d.type === 'ack') { job.acked(); return; }
        if (d.type === 'progress') { job.onProgress(d.n); return; }
        if (d.type === 'stage') { job.onStage(d.msg); return; }
        delete jobs[d.id];
        if (d.type === 'done') job.resolve({ bytes: d.bytes, keptText: d.keptText, mode: d.mode });
        else job.reject(new Error(d.message || 'worker failed'));
      };
      worker.onerror = function (ev) {
        // the worker itself is broken: fail every job on it and stop using it
        workerDead = true;
        var err = new Error(ev && ev.message ? ev.message : 'worker error');
        Object.keys(jobs).forEach(function (k) {
          if (jobs[k].acked) jobs[k].acked();      // stop its handshake timer
          jobs[k].reject(err); delete jobs[k];
        });
        try { worker.terminate(); } catch (e2) {}
        worker = null;
      };
      return worker;
    } catch (e) {
      workerDead = true;
      return null;
    }
  }

  function toTargetWorker(bytes, targetBytes, onProgress, onStage) {
    var w = getWorker();
    if (!w) return Promise.reject(new Error('no worker'));
    var id = ++seq;
    return new Promise(function (resolve, reject) {
      /* The worker acknowledges the job before doing anything, so this only
         has to cover the gap between posting and that reply - no amount of
         slow hardware belongs in it. Once acked the worker is trusted for as
         long as it needs, because a genuinely large document on a phone can
         sit between progress reports for a while and cutting it off to start
         again on the main thread would be slower, not safer. */
      var handshake = setTimeout(function () {
        if (!jobs[id]) return;
        delete jobs[id];
        reject(new Error('the worker did not respond'));
      }, ACK_TIMEOUT);
      jobs[id] = { resolve: resolve, reject: reject,
                   onProgress: onProgress, onStage: onStage,
                   acked: function () { clearTimeout(handshake); } };
      // deliberately not transferred: the fallback needs these bytes intact
      w.postMessage({ id: id, cmd: 'toTarget', bytes: bytes, targetBytes: targetBytes });
    });
  }

  /* Terminating is the only way to stop a worker mid-encode. The next job
     builds a fresh one, so this is not the same as the worker having failed
     and must not mark it dead. */
  function cancel() {
    cancelled = true;
    if (worker) {
      try { worker.terminate(); } catch (e) {}
      Object.keys(jobs).forEach(function (k) {
        if (jobs[k].acked) jobs[k].acked();
        jobs[k].reject(new Error('cancelled'));
        delete jobs[k];
      });
      worker = null;
    }
  }

  function toTarget(bytes, targetBytes, onProgress, onStage) {
    onProgress = onProgress || noop;
    onStage = onStage || noop;
    cancelled = false;

    if (!canUseWorker || workerDead) {
      return toTargetMain(bytes, targetBytes, onProgress, onStage);
    }
    return toTargetWorker(bytes, targetBytes, onProgress, onStage)
      .catch(function (err) {
        /* Any worker failure falls back rather than surfacing to the user. It
           costs the time already spent, which beats an error on a file the
           main-thread path can still compress. */
        if (cancelled) throw err;          // asked to stop, not a failure
        console.warn('compression worker failed, using the main thread:',
                     err && err.message);
        workerDead = true;
        return toTargetMain(bytes, targetBytes, onProgress, onStage);
      });
  }

  return { toTarget: toTarget, repack: repack, cancel: cancel,
           isCancelled: isCancelled, BASE_SCALE: BASE_SCALE,
           usingWorker: function () { return canUseWorker && !workerDead; } };
})();
