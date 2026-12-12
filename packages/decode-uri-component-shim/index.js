'use strict';
// RunLime shim for decode-uri-component 0.2.2 (used by query-string 7 inside expo-router on Expo SDK 57).
// Same API and results for well-formed input; malformed "%" sequences are decoded where they form valid UTF-8 and
// otherwise left as they are, in linear time. The original's recursive splitting could take a very long time on a
// crafted deep link (GHSA-qr28-fpjm-wq7f). Security review: docs/operations/SECURITY-PLAN.md §5.

var RUN = /(?:%[0-9a-fA-F]{2})+/g;
var TOKEN = /%[0-9a-fA-F]{2}/g;
var BOM = { '%FE%FF': '��', '%FF%FE': '��' };

// One run of %XX tokens that failed to decode as a whole: try each UTF-8 sequence (1 to 4 bytes) from left to right.
function decodeRun(run) {
  var tokens = run.match(TOKEN);
  var out = '';
  var i = 0;
  while (i < tokens.length) {
    var pair = tokens.slice(i, i + 2).join('').toUpperCase();
    if (BOM[pair]) {
      out += BOM[pair];
      i += 2;
      continue;
    }
    // Only the sequence length named by the first byte can decode (UTF-8), so try that one length, at most once.
    var lead = parseInt(tokens[i].slice(1), 16);
    var len = lead < 0x80 ? 1 : lead >= 0xc2 && lead <= 0xdf ? 2 : lead >= 0xe0 && lead <= 0xef ? 3 : lead >= 0xf0 && lead <= 0xf4 ? 4 : 0;
    var done = false;
    if (len > 0 && i + len <= tokens.length) {
      try {
        out += decodeURIComponent(tokens.slice(i, i + len).join(''));
        i += len;
        done = true;
      } catch (err) {
        // not valid UTF-8: keep the first token as written
      }
    }
    if (!done) {
      // Like the original, a lone %C2 becomes the replacement character; anything else stays as written.
      out += tokens[i].toUpperCase() === '%C2' ? '�' : tokens[i];
      i += 1;
    }
  }
  return out;
}

module.exports = function (encodedURI) {
  if (typeof encodedURI !== 'string') {
    throw new TypeError('Expected `encodedURI` to be of type `string`, got `' + typeof encodedURI + '`');
  }
  encodedURI = encodedURI.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(encodedURI);
  } catch (err) {
    return encodedURI.replace(RUN, decodeRun);
  }
};
