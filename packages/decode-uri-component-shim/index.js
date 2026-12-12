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
    var done = false;
    for (var len = Math.min(4, tokens.length - i); len > 0 && !done; len--) {
      try {
        out += decodeURIComponent(tokens.slice(i, i + len).join(''));
        i += len;
        done = true;
      } catch (err) {
        // try a shorter sequence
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
