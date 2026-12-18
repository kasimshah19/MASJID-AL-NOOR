import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const serverPermsPath = path.join(ROOT_DIR, 'server', 'src', 'config', 'permissions.js');
const serverConstantsPath = path.join(ROOT_DIR, 'server', 'src', 'config', 'constants.js');
const clientPermsPath = path.join(ROOT_DIR, 'client', 'src', 'config', 'permissions.js');

const [serverPermsMod, serverConstMod, clientPermsMod] = await Promise.all([
  import(pathToFileURL(serverPermsPath).href),
  import(pathToFileURL(serverConstantsPath).href),
  import(pathToFileURL(clientPermsPath).href),
]);

const compareEntries = (label, a, b) => {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  const mismatches = [];

  for (const key of keysA) {
    if (!(key in b)) {
      mismatches.push(`${label}: server key "${key}" missing from client`);
    } else if (a[key] !== b[key]) {
      mismatches.push(
        `${label}: value mismatch for "${key}" (server="${a[key]}", client="${b[key]}")`
      );
    }
  }

  for (const key of keysB) {
    if (!(key in a)) {
      mismatches.push(`${label}: client key "${key}" missing from server`);
    }
  }

  return mismatches;
};

const errors = [
  ...compareEntries('PERMISSIONS', serverPermsMod.PERMISSIONS, clientPermsMod.PERMISSIONS),
  ...compareEntries('ROLES', serverConstMod.ROLES, clientPermsMod.ROLES),
];

if (errors.length > 0) {
  console.error('RBAC constants sync check FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `Permissions & Roles sync verified cleanly (${Object.keys(serverPermsMod.PERMISSIONS).length} permissions, ${Object.keys(serverConstMod.ROLES).length} roles).`
);
