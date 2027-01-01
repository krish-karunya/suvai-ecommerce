import { AuditLogModel } from "@/server/db/models/audit-log";
import type { ACTOR_TYPES, AUDIT_ACTIONS } from "@/shared/enums";

import type { ClientSession } from "mongoose";

export interface AuditEntry {
  actor: { type: (typeof ACTOR_TYPES)[number]; id?: string };
  action: (typeof AUDIT_ACTIONS)[number];
  target?: { type: string; id: string };
  /** Codes, counts and field names only. Never names, mobiles, addresses or tokens (NFR-008). */
  details?: Record<string, string | number | boolean>;
  requestId?: string;
}

/** Adds a line to the audit trail (NFR-013). Lines can't be changed afterwards. */
export async function recordAudit(entry: AuditEntry, session?: ClientSession): Promise<void> {
  const { actor, action, target, details, requestId } = entry;
  const document = {
    actor,
    action,
    ...(target && { targetType: target.type, targetId: target.id }),
    ...(details && { details }),
    ...(requestId !== undefined && { requestId }),
  };
  await AuditLogModel.create([document], session ? { session } : {});
}
