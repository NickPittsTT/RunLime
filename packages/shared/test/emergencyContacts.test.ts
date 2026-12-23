import { describe, expect, it } from 'vitest';
import { contactsAfter, savedContacts } from '../../../supabase/functions/_shared/emergencyContacts';
import { contactMessage, smsLink, whatsappLink, whatsappNumber } from '../src/location';

const ana = { name: 'Ana', phone: '868-555-0101' };
const ben = { name: 'Ben', phone: '+1 868 555 0102', relationship: 'Brother' };
const cat = { name: 'Cat', phone: '555 0103' };

describe('up to three emergency contacts (L-3)', () => {
  it('reads the one contact saved by build 10 as a list of one', () => {
    expect(savedContacts(JSON.stringify(ana))).toEqual([ana]);
    expect(savedContacts(JSON.stringify({ contacts: [ana, ben] }))).toEqual([ana, ben]);
  });
  it('saves a list of up to three, trimmed; more, or one bad entry, saves nothing', () => {
    expect(contactsAfter({ contacts: [{ name: ' Ana ', phone: ' 868-555-0101 ', relationship: ' ' }, ben, cat] }, [])).toEqual([ana, ben, cat]);
    expect(contactsAfter({ contacts: [] }, [ana])).toEqual([]);
    expect(contactsAfter({ contacts: [ana, ben, cat, ana] }, [])).toBeNull();
    expect(contactsAfter({ contacts: [ana, { name: 'X', phone: 'abc' }] }, [ana])).toBeNull();
    for (const bad of [null, 'x', {}, { contacts: 'x' }, { name: '', phone: '868-555-0101' }]) expect(contactsAfter(bad, [ana])).toBeNull();
  });
  it('a save from build 10 changes the first contact and keeps the others', () => {
    expect(contactsAfter(cat, [ana, ben])).toEqual([cat, ben]);
    expect(contactsAfter(cat, [])).toEqual([cat]);
  });
});

describe('Tell [name] where I am', () => {
  it('turns Trinidad and Tobago and international numbers into the form WhatsApp needs, and never guesses', () => {
    for (const n of ['555 0103', '868-555-0103', '1 868 555 0103', '+1 (868) 555-0103', '011 1 868 555 0103']) expect(whatsappNumber(n)).toBe('18685550103');
    expect(whatsappNumber('+44 20 7946 0000')).toBe('442079460000');
    expect(whatsappNumber('0044 20 7946 0000')).toBe('442079460000');
    for (const n of ['123456', '55501031', '020 7946 0000']) expect(whatsappNumber(n)).toBeNull();
  });
  it('fills in the message, and nothing in it can break the link', () => {
    const text = 'Emergency. I am near A & B Road?\nMap: https://x.example/?q=1,2';
    expect(smsLink('868-555-0103', text, 'android')).toBe(`sms:8685550103?body=${encodeURIComponent(text)}`);
    expect(smsLink('+1 868 555 0103', text, 'ios')).toBe(`sms:+18685550103&body=${encodeURIComponent(text)}`);
    expect(whatsappLink('868-555-0103', text)).toBe(`whatsapp://send?phone=18685550103&text=${encodeURIComponent(text)}`);
    expect(whatsappLink('12345678', text)).toBeNull();
  });
  it('says so when the position is not known yet', () => {
    expect(contactMessage(null, null, 0)).toBe('Emergency. I need help. My position is not known yet.');
    expect(contactMessage({ lat: 10.65, lng: -61.5, accuracyM: 8, at: 1_000_000 }, null, 1_000_000)).toMatch(/^Emergency\. I could not get the street name.*\nMap: https:/);
  });
});
