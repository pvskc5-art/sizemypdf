/* SizeMyPDF - insert blank pages into a PDF, or duplicate pages in place.

   Both are lossless: existing pages are never redrawn. A blank page takes
   the visible size of the page it sits next to, so an A4 document gets A4
   blanks and a landscape page gets a landscape blank. A duplicate is a full
   copy of the page object, placed straight after the original. */
(function () {
  'use strict';

  function visibleSize(page) {
    var box = page.getCropBox();
    var r = ((page.getRotation().angle % 360) + 360) % 360;
    return (r === 90 || r === 270) ? [box.height, box.width] : [box.width, box.height];
  }

  var $ = function (id) { return document.getElementById(id); };

  function syncFields() {
    var dup = $('action').value === 'duplicate';
    $('blankOpts').hidden = dup;
    $('dupOpts').hidden = !dup;
    $('go').textContent = dup ? 'Duplicate pages' : 'Insert blank pages';
  }
  $('action').addEventListener('change', syncFields);
  syncFields();

  var ui = PageOps.init({
    suffix: 'pages-added',
    working: 'Adding pages…',

    run: function (doc, state) {
      var dup = $('action').value === 'duplicate';
      var n = state.pageCount;

      if (!dup) {
        var every = $('where').value === 'every';
        var before = $('side').value === 'before';
        var picked = every ? PageOps.parsePages('all', n, true)
                           : PageOps.parsePages($('blankAt').value, n, false);
        if (picked.bad.length) {
          ui.say('These page numbers are not in the document: ' + picked.bad.join(', ') +
                 '. It has ' + n + ' pages.');
          return null;
        }
        if (!picked.indices.length) { ui.say('Type the page numbers to add a blank page next to, such as 2 or 1, 4.'); return null; }

        var pages = doc.getPages();
        // highest index first, so earlier insertions do not shift later ones
        var order = picked.indices.slice().sort(function (a, b) { return b - a; });
        order.forEach(function (i) {
          var size = visibleSize(pages[i]);
          doc.insertPage(before ? i : i + 1, size);
        });
        var added = order.length;
        return doc.save({ useObjectStreams: true }).then(function (bytes) {
          return {
            bytes: bytes,
            headline: added + (added === 1 ? ' blank page added' : ' blank pages added'),
            meta: 'The document now has ' + (n + added) + ' pages. Existing pages were not changed.'
          };
        });
      }

      var which = PageOps.parsePages($('dupAt').value, n, false);
      var copies = parseInt($('copies').value, 10);
      if (which.bad.length) {
        ui.say('These page numbers are not in the document: ' + which.bad.join(', ') +
               '. It has ' + n + ' pages.');
        return null;
      }
      if (!which.indices.length) { ui.say('Type the pages to duplicate, such as 3 or 1-2.'); return null; }
      if (!(copies >= 1 && copies <= 20)) { ui.say('Choose between 1 and 20 copies.'); return null; }

      var targets = which.indices.slice().sort(function (a, b) { return b - a; });
      var wanted = [];
      targets.forEach(function (i) { for (var k = 0; k < copies; k++) wanted.push(i); });

      return doc.copyPages(doc, wanted).then(function (copied) {
        var at = 0;
        targets.forEach(function (i) {
          for (var k = 0; k < copies; k++) doc.insertPage(i + 1, copied[at++]);
        });
        var added = copied.length;
        return doc.save({ useObjectStreams: true }).then(function (bytes) {
          return {
            bytes: bytes,
            headline: added + (added === 1 ? ' page copy added' : ' page copies added'),
            meta: 'Each copy sits straight after its original. The document now has ' +
                  (n + added) + ' pages.'
          };
        });
      });
    }
  });
})();
