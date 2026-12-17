import useAuth from '../../hooks/useAuth.js';

/**
 * Conditionally renders UI based on user permissions.
 * UI convenience only — real authorization is always enforced on the server.
 */
const Can = ({ permission, fallback = null, children }) => {
  const { hasPermission } = useAuth();
  return hasPermission(permission) ? children : fallback;
};

export default Can;
