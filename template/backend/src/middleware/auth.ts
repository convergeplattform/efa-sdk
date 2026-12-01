// Re-export everything from @efa-one/sdk/backend/auth.
// App routes import from here instead of reaching into the SDK directly.
//
// Permission-Checks (requireAdmin, requirePermission, requireAdminOrPermission,
// requireInternalOrAdminOrPermission) lösen pro Aufruf einen Live-Lookup beim
// converge_access-Service aus — Permissions stehen NICHT im JWT.
//
// Service-Guards (requireRegistryKey, requireInternalOrAuth,
// requireInternalOrAdminOrPermission) brauchen seit @efa-one/sdk 2.0 Pflicht-
// `allowedCallers`: requireRegistryKey({ allowedCallers: [KERNEL_CALLER] }).
// Direkt eingehängt (router.use(requireRegistryKey)) antworten sie 500.
export {
  requireAuth,
  requireAdmin,
  requirePermission,
  requireAdminOrPermission,
  requireRegistryKey,
  requireInternalOrAuth,
  requireInternalOrAdminOrPermission,
  ANY_SERVICE,
  KERNEL_CALLER,
  type ProvenanceGuardOptions,
  type AuthRequest,
  type JwtPayload,
  type SessionPayload,
} from '@efa-one/sdk/backend/auth';
