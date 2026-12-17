const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const checks = [];

const runCheck = async (name, fn) => {
  try {
    await fn();
    checks.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (error) {
    checks.push({ name, passed: false, error: error.message });
    console.error(`FAIL: ${name} -> ${error.message}`);
  }
};

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const fetchJson = async (path) => {
  const response = await fetch(`${BASE_URL}${path}`);
  const body = await response.json();
  return { status: response.status, body };
};

const main = async () => {
  console.log(`Running Phase 1 smoke tests against ${BASE_URL}\n`);

  await runCheck('GET /health returns 200 with uptime and connected DB', async () => {
    const { status, body } = await fetchJson('/health');
    assert(status === 200, `Expected 200, got ${status}`);
    assert(body.success === true, 'Expected success: true');
    assert(typeof body.data?.uptime === 'number', 'Expected numeric uptime');
    assert(body.data?.db === 'connected', `Expected db: connected, got ${body.data?.db}`);
  });

  await runCheck('GET /settings returns MASJID AL-NOOR', async () => {
    const { status, body } = await fetchJson('/settings');
    assert(status === 200, `Expected 200, got ${status}`);
    assert(body.success === true, 'Expected success: true');
    assert(
      body.data?.name === 'MASJID AL-NOOR',
      `Expected name "MASJID AL-NOOR", got "${body.data?.name}"`
    );
  });

  await runCheck(
    'GET /prayer-times returns 6 sorted prayers with valid HH:mm and nextPrayer',
    async () => {
      const { status, body } = await fetchJson('/prayer-times');
      assert(status === 200, `Expected 200, got ${status}`);
      assert(body.success === true, 'Expected success: true');

      const prayers = body.data?.prayers;
      assert(Array.isArray(prayers) && prayers.length === 6, 'Expected 6 prayers');

      for (let i = 0; i < prayers.length; i += 1) {
        const p = prayers[i];
        assert(
          TIME_24H_REGEX.test(p.azaanTime),
          `Invalid azaanTime for ${p.name}: ${p.azaanTime}`
        );
        assert(
          TIME_24H_REGEX.test(p.jamaatTime),
          `Invalid jamaatTime for ${p.name}: ${p.jamaatTime}`
        );
        if (i > 0) {
          assert(
            p.order >= prayers[i - 1].order,
            'Prayer times are not sorted by order'
          );
        }
      }

      assert(
        body.data?.nextPrayer && typeof body.data.nextPrayer.name === 'string',
        'Expected nextPrayer object'
      );
      assert(
        typeof body.data.nextPrayer.secondsUntil === 'number',
        'Expected numeric nextPrayer.secondsUntil'
      );
      assert(
        typeof body.data?.serverTime === 'string' &&
          !Number.isNaN(new Date(body.data.serverTime).getTime()),
        'Expected valid ISO serverTime'
      );
      assert(typeof body.data?.timeZone === 'string', 'Expected timeZone string');
      assert(typeof body.data?.isFriday === 'boolean', 'Expected boolean isFriday');
    }
  );

  await runCheck('GET /announcements returns valid pagination shape', async () => {
    const { status, body } = await fetchJson('/announcements?page=1&limit=3');
    assert(status === 200, `Expected 200, got ${status}`);
    assert(body.success === true, 'Expected success: true');
    assert(Array.isArray(body.data), 'Expected data array');
    assert(body.pagination, 'Expected pagination object');
    assert(body.pagination.page === 1, 'Expected pagination.page === 1');
    assert(body.pagination.limit === 3, 'Expected pagination.limit === 3');
    assert(typeof body.pagination.total === 'number', 'Expected numeric pagination.total');
    assert(
      typeof body.pagination.totalPages === 'number',
      'Expected numeric pagination.totalPages'
    );
  });

  await runCheck('GET /announcements/invalid-id returns 400', async () => {
    const { status, body } = await fetchJson('/announcements/invalid-id');
    assert(status === 400, `Expected 400, got ${status}`);
    assert(body.success === false, 'Expected success: false');
  });

  await runCheck('GET /announcements?limit=999 returns 400', async () => {
    const { status, body } = await fetchJson('/announcements?limit=999');
    assert(status === 400, `Expected 400, got ${status}`);
    assert(body.success === false, 'Expected success: false');
  });

  await runCheck('GET /unknown-route returns 404', async () => {
    const { status, body } = await fetchJson('/unknown-route');
    assert(status === 404, `Expected 404, got ${status}`);
    assert(body.success === false, 'Expected success: false');
  });

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);

  if (failed.length > 0) {
    process.exit(1);
  }
  process.exit(0);
};

main().catch((error) => {
  console.error('Smoke test runner crashed:', error.message);
  process.exit(1);
});
