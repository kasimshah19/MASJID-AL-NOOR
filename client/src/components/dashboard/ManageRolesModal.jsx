import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { ROLES, ROLE_LABELS, extractUserRoles } from '../../config/permissions.js';
import { getRoles } from '../../api/roles.api.js';
import { updateUserRoles } from '../../api/users.api.js';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Badge from '../ui/Badge.jsx';
import Spinner from '../ui/Spinner.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';

const sortRoleKeys = (keys, catalog) => {
  const priorityMap = new Map(
    catalog.map((r, idx) => [r.key, r.priority ?? idx * 10])
  );
  return [...keys].sort(
    (a, b) =>
      (priorityMap.get(a) ?? 999) - (priorityMap.get(b) ?? 999) ||
      a.localeCompare(b)
  );
};

const sameSets = (a, b) => {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== setB.size) return false;
  for (const val of setA) {
    if (!setB.has(val)) return false;
  }
  return true;
};

const ManageRolesModalContent = ({
  user,
  rolesCatalog: providedCatalog = null,
  onClose,
  onSaved,
  onErrorToast,
  saving,
  setSaving,
}) => {
  const initialRoles = useMemo(() => {
    const base = extractUserRoles(user);
    return base.includes(ROLES.MEMBER) ? base : [...base, ROLES.MEMBER];
  }, [user]);

  const [catalog, setCatalog] = useState(providedCatalog || []);
  const [loading, setLoading] = useState(
    !(Array.isArray(providedCatalog) && providedCatalog.length > 0)
  );
  const [loadError, setLoadError] = useState(null);
  const [selectedRoles, setSelectedRoles] = useState(initialRoles);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (Array.isArray(providedCatalog) && providedCatalog.length > 0) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    getRoles({ signal: controller.signal })
      .then((roles) => {
        if (!active) return;
        setCatalog(Array.isArray(roles) ? roles : []);
        setLoading(false);
      })
      .catch((err) => {
        if (
          !active ||
          err?.isCanceled ||
          err?.name === 'CanceledError' ||
          err?.code === 'ERR_CANCELED'
        ) {
          return;
        }
        setLoadError(err);
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [providedCatalog]);

  const orderedSelected = useMemo(
    () => sortRoleKeys(selectedRoles, catalog),
    [selectedRoles, catalog]
  );

  const orderedInitial = useMemo(
    () => sortRoleKeys(initialRoles, catalog),
    [initialRoles, catalog]
  );

  const effectivePermissions = useMemo(() => {
    const selectedSet = new Set(orderedSelected);
    const union = new Set();
    for (const roleDef of catalog) {
      if (selectedSet.has(roleDef.key)) {
        for (const perm of roleDef.permissions || []) {
          union.add(perm);
        }
      }
    }
    return [...union].sort();
  }, [catalog, orderedSelected]);

  const hasChanged = !sameSets(orderedSelected, orderedInitial);

  const handleToggleRole = (roleKey) => {
    if (roleKey === ROLES.MEMBER) return;
    setSelectedRoles((prev) => {
      const next = prev.includes(roleKey)
        ? prev.filter((k) => k !== roleKey)
        : [...prev, roleKey];
      return next.includes(ROLES.MEMBER) ? next : [...next, ROLES.MEMBER];
    });
  };

  const handleSave = async () => {
    if (!user || !hasChanged) return;
    setSaving(true);
    setServerError('');
    try {
      const updatedUser = await updateUserRoles(user._id, orderedSelected);
      onSaved?.(updatedUser, orderedInitial, orderedSelected);
    } catch (err) {
      const msg = err?.message || 'Could not update user roles.';
      setServerError(msg);
      onErrorToast?.(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Spinner label="Loading roles catalog..." />;
  }

  if (loadError) {
    return <ErrorMessage error={loadError} />;
  }

  return (
    <div className="space-y-4">
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-900"
        >
          {serverError}
        </div>
      )}

      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {catalog.map((roleDef) => {
          const isMember = roleDef.key === ROLES.MEMBER;
          const checked = isMember || orderedSelected.includes(roleDef.key);
          return (
            <label
              key={roleDef.key}
              className={`flex items-start gap-3 rounded-xl border p-3 text-sm transition-colors ${
                isMember
                  ? 'border-border bg-surface-muted/60 cursor-not-allowed'
                  : checked
                    ? 'border-primary-300 bg-primary-50/50 cursor-pointer'
                    : 'border-border hover:bg-surface-muted/40 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={isMember || saving}
                onChange={() => handleToggleRole(roleDef.key)}
                aria-label={roleDef.name || roleDef.key}
                className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary-700 focus:ring-primary-600"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">
                    {roleDef.name || ROLE_LABELS[roleDef.key] || roleDef.key}
                  </span>
                  <Badge variant="neutral">{roleDef.key}</Badge>
                  {isMember && (
                    <span className="text-xs text-ink-muted">
                      Base role, always included
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-muted">{roleDef.description}</p>
              </div>
            </label>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-surface-muted/40 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
          <span>Effective Permissions ({effectivePermissions.length})</span>
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
          {effectivePermissions.map((perm) => (
            <code
              key={perm}
              className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink border border-border"
            >
              {perm}
            </code>
          ))}
        </div>
      </div>

      {hasChanged && user && (
        <div
          role="status"
          className="rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 text-xs text-primary-900"
        >
          Change roles of <strong>{user.name}</strong> from{' '}
          <code>[{orderedInitial.join(', ')}]</code> to{' '}
          <code>[{orderedSelected.join(', ')}]</code>?
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="ghost"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          loading={saving}
          disabled={!hasChanged}
          onClick={handleSave}
        >
          Save Roles
        </Button>
      </div>
    </div>
  );
};

/**
 * Multi-role assignment modal fetching live role definitions & permission lists from GET /api/roles.
 */
const ManageRolesModal = ({
  open,
  user,
  rolesCatalog = null,
  onClose,
  onSaved,
  onErrorToast,
}) => {
  const [saving, setSaving] = useState(false);

  return (
    <Modal
      open={open}
      title={user ? `Manage Roles — ${user.name}` : 'Manage Roles'}
      onClose={() => !saving && onClose?.()}
    >
      {open && user && (
        <ManageRolesModalContent
          key={`${user._id}-${open}`}
          user={user}
          rolesCatalog={rolesCatalog}
          onClose={onClose}
          onSaved={onSaved}
          onErrorToast={onErrorToast}
          saving={saving}
          setSaving={setSaving}
        />
      )}
    </Modal>
  );
};

export default ManageRolesModal;
