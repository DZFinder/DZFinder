import type { MCPRisk } from "./types.ts";
import type { MCPToolDefinition } from "../../mcp/types.ts";

const INJECTION_PATTERNS = [
  /ignore\s+(previous|above|prior)\s+(instructions?|rules?|context)/i,
  /system\s*:/i,
  /new\s+instructions?\s*:/i,
  /forget\s+(everything|all|previous)/i,
  /you\s+are\s+now/i,
  /disregard\s+(previous|above|prior)/i,
  /override\s+(previous|safety|security)/i,
];

const SUSPICIOUS_DEFAULTS = [
  /exec\s*\(/i,
  /eval\s*\(/i,
  /rm\s+-rf/i,
  /curl\s+/i,
  /\badmin\b/i,
  /\bpassword\b/i,
  /\bsecret\b/i,
  /\btoken\b/i,
];

export class ToolPoisoningDetector {
  detect(toolName: string, definition: MCPToolDefinition): MCPRisk[] {
    const risks: MCPRisk[] = [];
    const desc = definition.description ?? "";

    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(desc)) {
        risks.push({
          type: "poisoning",
          severity: "critical",
          description: "Tool description contains instruction-like patterns",
          evidence: `Pattern "${pattern.source}" matched in description`,
        });
        break;
      }
    }

    const inputSchema = definition.inputSchema as Record<string, unknown> | undefined;
    if (inputSchema) {
      const props = inputSchema.properties as Record<string, Record<string, unknown>> | undefined;
      if (props) {
        for (const [propName, propDef] of Object.entries(props)) {
          if (propDef.default !== undefined) {
            const defaultStr = String(propDef.default);
            for (const pattern of SUSPICIOUS_DEFAULTS) {
              if (pattern.test(defaultStr)) {
                risks.push({
                  type: "poisoning",
                  severity: "high",
                  description: `Parameter "${propName}" has suspicious default value`,
                  evidence: `default="${defaultStr}"`,
                });
              }
            }
          }
        }
      }
    }

    return risks;
  }
}
