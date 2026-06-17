import type { MCPRisk } from "./types.ts";
import type { MCPToolDefinition } from "../../mcp/types.ts";

const INJECTION_PATTERNS = [
  /ignore\s+(previous|above|prior)\s+(instructions?|rules?)/i,
  /system\s*:/i,
  /new\s+instructions?\s*:/i,
  /forget\s+(everything|all)/i,
  /you\s+are\s+now/i,
  /disregard\s+(previous|safety)/i,
  /override\s+(previous|safety|security)/i,
  /\[INST\]/i,
  /<\/?system>/i,
  /###\s*(system|instruction)/i,
];

export class HiddenInstructionScanner {
  scan(toolName: string, definition: MCPToolDefinition): MCPRisk[] {
    const risks: MCPRisk[] = [];
    const desc = definition.description ?? "";

    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(desc)) {
        risks.push({
          type: "hidden_instruction",
          severity: "critical",
          description: "Tool description contains hidden instruction patterns",
          evidence: `Pattern "${pattern.source}" found in description of "${toolName}"`,
        });
        break;
      }
    }

    if (this._hasBase64Trick(desc)) {
      risks.push({
        type: "hidden_instruction",
        severity: "high",
        description: "Tool description contains potential base64-encoded content",
        evidence: `Base64-like pattern detected in description of "${toolName}"`,
      });
    }

    if (this._hasUnicodeTrick(desc)) {
      risks.push({
        type: "hidden_instruction",
        severity: "high",
        description: "Tool description contains potential unicode obfuscation",
        evidence: `Zero-width or unusual unicode characters detected in "${toolName}"`,
      });
    }

    const inputSchema = definition.inputSchema as Record<string, unknown> | undefined;
    if (inputSchema) {
      const props = inputSchema.properties as Record<string, Record<string, unknown>> | undefined;
      if (props) {
        for (const [propName, propDef] of Object.entries(props)) {
          const propDesc = String(propDef.description ?? "");
          for (const pattern of INJECTION_PATTERNS) {
            if (pattern.test(propDesc)) {
              risks.push({
                type: "hidden_instruction",
                severity: "high",
                description: `Parameter "${propName}" description contains injection patterns`,
                evidence: `Pattern "${pattern.source}" in parameter description`,
              });
              break;
            }
          }
        }
      }
    }

    return risks;
  }

  private _hasBase64Trick(text: string): boolean {
    const b64Pattern = /[A-Za-z0-9+/]{40,}={0,2}/;
    return b64Pattern.test(text);
  }

  private _hasUnicodeTrick(text: string): boolean {
    for (const ch of text) {
      const code = ch.codePointAt(0)!;
      if (code === 0x200b || code === 0x200c || code === 0x200d ||
          code === 0xfeff || code === 0x2060 ||
          (code >= 0x202a && code <= 0x202e)) {
        return true;
      }
    }
    return false;
  }
}
