/* SizeMyPDF - add a header and/or footer line to the pages of a PDF.

   Text is drawn on top of each page with pdf-lib; nothing underneath is
   touched. {page} and {total} in the text become the page number and the
   page count. Placement follows the page as it is displayed, so a page that
   carries a /Rotate flag gets its header along its visible top edge, not
   along the edge that happens to be "top" in the file. */
(function () {
  'use strict';

  var M = 28;                                   // ~10 mm from the edge

  /* Where a point measured on the page as displayed (vx, vy, origin at the
     visible bottom-left) lands in the page's own coordinates, and which way
     text has to run to read left to right on screen. */
  function place(page, vx, vy) {
    var box = page.getCropBox();
    var w = box.width, h = box.height, x0 = box.x, y0 = box.y;
    var r = ((page.getRotation().angle % 360) + 360) % 360;
    if (r === 90)  return { x: x0 + w - vy, y: y0 + vx,     rot: 90 };
    if (r === 180) return { x: x0 + w - vx, y: y0 + h - vy, rot: 180 };
    if (r === 270) return { x: x0 + vy,     y: y0 + h - vx, rot: 270 };
    return { x: x0 + vx, y: y0 + vy, rot: 0 };
  }

  function visibleSize(page) {
    var box = page.getCropBox();
    var r = ((page.getRotation().angle % 360) + 360) % 360;
    return (r === 90 || r === 270) ? { w: box.height, h: box.width }
                                   : { w: box.width, h: box.height };
  }

  // The standard fonts only cover Latin text. Find the first character that
  // cannot be drawn, so the message can name it instead of failing vaguely.
  function badChar(font, text) {
    for (var i = 0; i < text.length; i++) {
      try { font.encodeText(text[i]); } catch (e) { return text[i]; }
    }
    return null;
  }

  function fill(tpl, n, total) {
    return tpl.replace(/\{page\}/gi, String(n)).replace(/\{total\}/gi, String(total));
  }

  var ui = PageOps.init({
    suffix: 'header-footer',
    working: 'Adding the header and footer…',

    run: function (doc, state) {
      var head = document.getElementById('htext').value.trim();
      var foot = document.getElementById('ftext').value.trim();
      var align = document.getElementById('align').value;          // left | centre | right
      var size = parseInt(document.getElementById('size').value, 10) || 10;
      var skipFirst = document.getElementById('skipfirst').checked;
      var range = PageOps.parsePages(document.getElementById('pages').value,
                                     state.pageCount, true);

      if (!head && !foot) {
        ui.say('Type a header, a footer, or both.');
        return null;
      }
      if (range.bad.length) {
        ui.say('These page numbers are not in the document: ' + range.bad.join(', ') +
               '. It has ' + state.pageCount + ' pages.');
        return null;
      }

      return doc.embedFont(PDFLib.StandardFonts.Helvetica).then(function (font) {
        var bad = badChar(font, head + foot);
        if (bad) {
          ui.say('This tool can only write Latin letters, numbers and common symbols, ' +
                 'and the text includes "' + bad + '". Remove that character and try again.');
          return null;
        }

        var pages = doc.getPages(), total = pages.length, done = 0;
        var chosen = {};
        range.indices.forEach(function (i) { chosen[i] = 1; });

        pages.forEach(function (page, i) {
          if (!chosen[i] || (skipFirst && i === 0)) return;
          var vis = visibleSize(page);
          [[head, vis.h - M - size * 0.75], [foot, M]].forEach(function (line) {
            if (!line[0]) return;
            var text = fill(line[0], i + 1, total);
            var tw = font.widthOfTextAtSize(text, size);
            var vx = align === 'left' ? M : align === 'right' ? vis.w - M - tw : (vis.w - tw) / 2;
            var p = place(page, vx, line[1]);
            page.drawText(text, {
              x: p.x, y: p.y, size: size, font: font,
              rotate: PDFLib.degrees(p.rot),
              color: PDFLib.rgb(0.25, 0.25, 0.25)
            });
          });
          done++;
        });

        if (!done) {
          ui.say('No pages were left to stamp. Check the page range and the first-page option.');
          return null;
        }

        return doc.save({ useObjectStreams: true }).then(function (bytes) {
          var what = head && foot ? 'Header and footer' : head ? 'Header' : 'Footer';
          return {
            bytes: bytes,
            headline: what + ' added to ' + done + (done === 1 ? ' page' : ' pages'),
            meta: 'The text was drawn on top of the existing pages, so nothing else changed and any text in the document stays selectable.'
          };
        });
      });
    }
  });
})();
