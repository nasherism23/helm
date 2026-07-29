import { utf8ToBase64 } from '../saveToDevice';

describe('utf8ToBase64', () => {
  it('encodes plain ASCII to standard base64', () => {
    expect(utf8ToBase64('hello')).toBe('aGVsbG8=');
  });

  it('round-trips a JSON payload through base64 → utf-8', () => {
    const original = JSON.stringify({ north: 'Live near water', kids: 2 });
    const encoded = utf8ToBase64(original);
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    expect(decoded).toBe(original);
  });

  it('preserves multi-byte UTF-8 characters (curly quotes, accents)', () => {
    // The JSON backup shape can include North Star text with curly
    // apostrophes and non-ASCII words; a broken encoder would corrupt
    // these silently, which is precisely the class of failure the SAF
    // save flow needs to be immune to.
    const original = 'you’re — café, señor, 你好';
    const encoded = utf8ToBase64(original);
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    expect(decoded).toBe(original);
  });
});
