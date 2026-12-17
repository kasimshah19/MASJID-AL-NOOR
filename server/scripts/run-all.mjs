import { spawnSync } from 'node:child_process';

/**
 * Run all backend verification suites sequentially, stopping immediately on first failure.
 */
const SUITES = [
  'test:unit',
  'test:smoke',
  'test:auth',
  'test:rbac',
  'test:prayer',
  'test:announcements',
  'test:settings',
  'test:profile',
];

for (const script of SUITES) {
  console.log(`\n==================== ${script} ====================`);
  const res =
    process.platform === 'win32'
      ? spawnSync('cmd.exe', ['/d', '/s', '/c', `npm run ${script}`], {
          stdio: 'inherit',
        })
      : spawnSync('npm', ['run', script], { stdio: 'inherit' });

  if (res.status !== 0) {
    console.error(`\n[test:all] Stopped at failing suite: ${script}`);
    process.exit(res.status || 1);
  }
}

console.log('\nAll 8 core backend suites in test:all passed.');
