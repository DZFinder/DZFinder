export { ShieldScanner } from "./ShieldScanner.ts";
export type { ShieldRule, ShieldFinding, ScanContext } from "./ShieldScanner.ts";
export { createSecretDetectionRules } from "./rules/secretDetection.ts";
export { createInjectionDetectionRules } from "./rules/injectionDetection.ts";
export { createCodeQualitySecurityRules } from "./rules/codeQuality.ts";

import { ShieldScanner } from "./ShieldScanner.ts";
import { createSecretDetectionRules } from "./rules/secretDetection.ts";
import { createInjectionDetectionRules } from "./rules/injectionDetection.ts";
import { createCodeQualitySecurityRules } from "./rules/codeQuality.ts";

export function createDefaultShieldScanner(): ShieldScanner {
  const scanner = new ShieldScanner();

  for (const rule of createSecretDetectionRules()) {
    scanner.register(rule);
  }

  for (const rule of createInjectionDetectionRules()) {
    scanner.register(rule);
  }

  for (const rule of createCodeQualitySecurityRules()) {
    scanner.register(rule);
  }

  return scanner;
}
