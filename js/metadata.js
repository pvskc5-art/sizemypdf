/* SizeMyPDF - view and edit a PDF's document information (title, author,
   subject, keywords, creator, producer), or remove it.

   Two places can hold this information: the Info dictionary, which every
   reader understands, and an XMP metadata stream, which many readers prefer
   when it is present. pdf-lib only writes the Info dictionary, so when the
   file also has an XMP stream it is removed on save. Otherwise a reader could
   keep showing the old title from XMP and the edit would look as if it had
   not worked. Nothing on the pages is touched. */
(function () {
  'use strict';

  var FIELDS = [['Title', 'mTitle'], ['Author', 'mAuthor'], ['Subject', 'mSubject'],
                ['Keywords', 'mKeywords'], ['Creator', 'mCreator'], ['Producer', 'mProducer']];
  var $ = function (id) { return document.getElementById(id); };
  var original = {};

  function dateText(d) {
    if (!d || isNaN(d.getTime())) return 'not recorded';
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  }

  function infoString(dict, key) {
    var v = dict.lookup(PDFLib.PDFName.of(key));
    if (!v || typeof v.decodeText !== 'function') return '';
    try { return v.decodeText(); } catch (e) { return ''; }
  }

  $('wipe').addEventListener('change', function () {
    var off = $('wipe').checked;
    FIELDS.forEach(function (f) { $(f[1]).disabled = off; });
    $('go').textContent = off ? 'Remove information' : 'Save changes';
  });

  var ui = PageOps.init({
    suffix: 'metadata',
    working: 'Saving…',

    onLoad: function (state) {
      PDFLib.PDFDocument.load(state.bytes.slice(0), { ignoreEncryption: true, updateMetadata: false })
        .then(function (doc) {
          var info = doc.getInfoDict();
          original = {};
          FIELDS.forEach(function (f) {
            original[f[0]] = infoString(info, f[0]);
            $(f[1]).value = original[f[0]];
          });
          $('created').textContent = dateText(doc.getCreationDate());
          $('modified').textContent = dateText(doc.getModificationDate());
          var xmp = !!doc.catalog.get(PDFLib.PDFName.of('Metadata'));
          $('xmpNote').hidden = !xmp;
          $('wipe').checked = false;
          $('wipe').dispatchEvent(new Event('change'));
        })
        .catch(function () { ui.say('Could not read the document information.'); });
    },

    run: function (_, state) {
      var wipe = $('wipe').checked;
      return PDFLib.PDFDocument.load(state.bytes.slice(0), { ignoreEncryption: true, updateMetadata: false })
        .then(function (doc) {
          var info = doc.getInfoDict();
          var hadXmp = !!doc.catalog.get(PDFLib.PDFName.of('Metadata'));
          var changed = [];

          if (wipe) {
            info.keys().forEach(function (k) { info.delete(k); });
          } else {
            FIELDS.forEach(function (f) {
              var v = $(f[1]).value.trim();
              if (v === original[f[0]]) return;
              changed.push(f[0].toLowerCase());
              var name = PDFLib.PDFName.of(f[0]);
              if (v) info.set(name, PDFLib.PDFHexString.fromText(v));
              else info.delete(name);
            });
            if (!changed.length) {
              ui.say('Nothing has changed yet. Edit a field, or tick the box to remove everything.');
              return null;
            }
            doc.setModificationDate(new Date());
          }
          if (hadXmp) doc.catalog.delete(PDFLib.PDFName.of('Metadata'));

          return doc.save({ useObjectStreams: true }).then(function (bytes) {
            var meta = wipe
              ? 'Title, author, subject, keywords, creator, producer and dates were removed. The pages are unchanged.'
              : 'Changed: ' + changed.join(', ') + '. The modified date was set to now. The pages are unchanged.';
            if (hadXmp) meta += ' The file also had an XMP copy of this information, which was removed so readers do not keep showing the old values.';
            return { bytes: bytes, headline: wipe ? 'Document information removed' : 'Document information saved', meta: meta };
          });
        });
    }
  });
})();
