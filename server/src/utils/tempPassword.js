import { randomInt } from 'node:crypto';

// Ambiguous characters (0, O, o, 1, l, I) intentionally excluded for readability.
// SECURITY: Never log, store in plaintext, or include temporary passwords in audit/error output.
const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '@#$%&*!?';
const ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;

const TEMP_PASSWORD_LENGTH = 12;

const pickChar = (charset) => charset[randomInt(0, charset.length)];

/**
 * Generate a cryptographically random 12-character temporary password
 * containing uppercase, lowercase, digit, and symbol characters without ambiguous glyphs.
 */
export const generateTemporaryPassword = () => {
  const chars = [
    pickChar(UPPERCASE),
    pickChar(LOWERCASE),
    pickChar(DIGITS),
    pickChar(SYMBOLS),
  ];

  while (chars.length < TEMP_PASSWORD_LENGTH) {
    chars.push(pickChar(ALL_CHARS));
  }

  // Unbiased Fisher-Yates shuffle via crypto.randomInt
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
};
