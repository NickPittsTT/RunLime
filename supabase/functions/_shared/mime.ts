// Plain-text email as an RFC 5322 message (no npm imports; unit-tested from packages/shared). UTF-8 subject via
// RFC 2047; base64 body (no dot-stuffing or line-length issues on the SMTP DATA stream).

// B12 (message 2026-12-12-03 §2f): encode in chunks; spreading a long body's bytes into one call can overflow the stack.
const b64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);

export function buildMessage(m: { from: string; fromName?: string; to: string; subject: string; text: string; date?: Date; id?: string }): string {
  const domain = m.from.split('@')[1] ?? 'localhost';
  const body = b64(m.text.replace(/\r?\n/g, '\r\n')).replace(/.{1,76}/g, '$&\r\n');
  return [
    `From: ${m.fromName ? `${encodeHeader(m.fromName)} <${m.from}>` : m.from}`,
    `To: ${m.to}`,
    `Subject: ${encodeHeader(m.subject)}`,
    `Date: ${(m.date ?? new Date()).toUTCString()}`,
    `Message-ID: <${m.id ?? crypto.randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ].join('\r\n');
}

/** SMTP addresses must be bare and safe for the command line. */
export function isPlainAddress(a: string): boolean {
  return /^[^\s<>()@,;:"]+@[^\s<>()@,;:"]+\.[^\s<>()@,;:"]+$/.test(a);
}
