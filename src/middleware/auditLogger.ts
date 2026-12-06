export interface ToolAuditEvent {
  toolName: string;
  actorType?: 'anonymous' | 'guest' | 'host';
  userId?: number;
  lang?: string;
  durationMs: number;
  resultCount?: number;
  isError: boolean;
  errorMessage?: string;
}

export function logToolAudit(event: ToolAuditEvent): void {
  const payload = {
    type: 'mcp_tool_audit',
    timestamp: new Date().toISOString(),
    ...event,
  };
  if (event.isError) {
    console.error(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
