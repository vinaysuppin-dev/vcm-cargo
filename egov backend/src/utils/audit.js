export function actorLabel(req) {
  return req?.user?.staff_id || 'SYSTEM';
}

export function buildAuditEntry(req, action, changes = {}) {
  return JSON.stringify({
    at: new Date().toISOString(),
    by: actorLabel(req),
    user_id: req?.user?.id ?? null,
    name: req?.user?.full_name ?? 'System',
    action,
    changes,
  });
}

export const APPEND_UPDATED_LOG_SQL =
  "JSON_ARRAY_APPEND(COALESCE(updated_log, JSON_ARRAY()), '$', CAST(? AS JSON))";
