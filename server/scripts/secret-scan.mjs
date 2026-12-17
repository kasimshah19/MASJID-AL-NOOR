import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Scan all git-tracked files for accidentally committed secrets, credentials,
 * private keys, or non-placeholder .env entries.
 * Exits 0 when clean, 1 on any violation.
 */
const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
}).trim();

const trackedFiles = execFileSync('git', ['ls-files'], {
  cwd: repoRoot,
  encoding: 'utf8',
})
  .split(/\r?\n/)
  .filter(Boolean);

const PLACEHOLDER_VALUE = /^(your_|change_this_|replace_with_|<|example|dummy|test)/i;

const findings = [];

for (const relPath of trackedFiles) {
  // Self-exclude this scanner
  if (relPath === 'server/scripts/secret-scan.mjs') continue;

  const isExampleEnv =
    relPath.endsWith('.env.example') || relPath.endsWith('.env.production.example');

  if (/(^|\/)\.env(\.[^/]+)?$/.test(relPath) && !isExampleEnv) {
    findings.push(`${relPath}: real .env file must never be tracked by git`);
    continue;
  }

  const absPath = path.join(repoRoot, relPath);
  if (!fs.existsSync(absPath)) continue;

  const stat = fs.statSync(absPath);
  if (!stat.isFile() || stat.size > 1024 * 1024) continue;

  const content = fs.readFileSync(absPath, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;

    // 1. Real MongoDB URIs with non-placeholder credentials
    const mongoMatch = /mongodb(?:\+srv)?:\/\/([^/\s:@]+):([^/\s@]+)@/i.exec(line);
    if (mongoMatch) {
      const user = mongoMatch[1];
      const pass = mongoMatch[2];
      if (!user.startsWith('<') && !pass.startsWith('<')) {
        findings.push(
          `${relPath}:${lineNum}: MongoDB connection URI with embedded credentials detected`
        );
      }
    }

    // 2. Non-placeholder JWT_SECRET or CLOUDINARY_API_SECRET assignments
    const envSecretMatch =
      /^(?:JWT_SECRET|CLOUDINARY_API_SECRET)\s*=\s*([^\s#]+)/.exec(line.trim());
    if (envSecretMatch && !PLACEHOLDER_VALUE.test(envSecretMatch[1])) {
      findings.push(
        `${relPath}:${lineNum}: hard-coded secret assignment detected`
      );
    }

    // 3. Private key blocks
    if (/-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/.test(line)) {
      findings.push(`${relPath}:${lineNum}: private key block detected`);
    }

    // 4. Default seed admin password outside dev docs/REST examples/security guards
    const allowedSeedRefContext =
      relPath.startsWith('server/requests/') ||
      relPath === 'server/src/seed/seed.js' ||
      relPath === 'docs/' ||
      relPath.startsWith('docs/') ||
      relPath === 'DEPLOYMENT.md' ||
      relPath === 'SECURITY.md' ||
      relPath === 'README.md';

    if (!allowedSeedRefContext && line.includes('ChangeMe@123')) {
      findings.push(
        `${relPath}:${lineNum}: default seed password string found in application code`
      );
    }
  });
}

if (findings.length > 0) {
  console.error('\n[SECRET SCAN FAILED] Potential secrets detected in tracked files:\n');
  for (const item of findings) {
    console.error(`  - ${item}`);
  }
  console.error('');
  process.exit(1);
}

console.log(`Secret scan passed cleanly across ${trackedFiles.length} tracked files.`);
