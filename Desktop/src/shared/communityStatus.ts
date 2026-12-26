/** Local capabilities only. Never authorize a hosted operation from this value. */
export function communityStatus() {
  return {
    valid: true,
    tier: 'community_preview',
    mode: 'community_preview',
    reason: 'Community preview. Local capabilities only.',
    seats: 1,
    maxActiveEmployees: 13,
    expiresAt: null,
    features: {
      offlineWorkspace: true,
      employeeStudio: true,
      tokenAccounting: true,
      colabExchange: true,
      teamSync: false,
      enterpriseAuditExport: false,
      priorityAutoUpdateChannel: false,
    },
  } as const;
}
