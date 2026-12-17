import { randomBytes } from 'node:crypto';

// Generate a cryptographically secure 64-byte hex string (128 chars) for JWT_SECRET.
const secret = randomBytes(64).toString('hex');
console.log(secret);
