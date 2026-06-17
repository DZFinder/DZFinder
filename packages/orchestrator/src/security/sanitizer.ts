export interface SanitizationResult {
  sanitized: string;
  wasModified: boolean;
  redactions: Array<{ type: string; original: string; replaced: string }>;
}

export interface SanitizeOptions {
  redactSecrets?: boolean;
  redactPII?: boolean;
  stripControlChars?: boolean;
  maxLength?: number;
  allowedHTMLTags?: string[];
}

const CONTROL_CHAR_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
const NULL_BYTE_REGEX = /\0/g;
const ANSI_ESCAPE_REGEX = /\x1B\[[0-9;]*[A-Za-z]|\x1B\][^\x07]*\x07|\x1B[^[\]()][0-9;]*[A-Za-z]/g;
const UNICODE_NORMALIZE_FORM = "NFC" as const;

const SECRET_PATTERNS: Array<{
  type: string;
  pattern: RegExp;
  captureGroup?: number;
}> = [
  {
    type: "private_key",
    pattern: /-----BEGIN\s+[A-Z\s]*PRIVATE KEY-----[\s\S]*?-----END\s+[A-Z\s]*PRIVATE KEY-----/g,
  },
  {
    type: "bearer_token",
    pattern: /Bearer\s+sk-[A-Za-z0-9_-]{20,}/g,
  },
  {
    type: "openai_key",
    pattern: /\bsk-[A-Za-z0-9]{20,}T3BlbkFJ[A-Za-z0-9]{20,}\b/g,
  },
  {
    type: "anthropic_key",
    pattern: /\bsk-ant-api03-[A-Za-z0-9\-_]{80,}\b/g,
  },
  {
    type: "generic_sk_key",
    pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    type: "aws_access_key",
    pattern: /\bAKIA[A-Z0-9]{16}\b/g,
  },
  {
    type: "aws_secret_key",
    pattern: /\b(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY)\s*[=:]\s*[A-Za-z0-9/+=]{40}\b/g,
  },
  {
    type: "database_url",
    pattern: /\b(?:postgresql|postgres|mysql|mongodb|redis|mssql):\/\/[^\s"'<>]+/g,
  },
  {
    type: "password_assignment",
    pattern: /\b(?:password|passwd|pwd)\s*[=:]\s*[^\s"'<>;}\])]{8,}/gi,
  },
  {
    type: "secret_assignment",
    pattern: /\b(?:secret|SECRET)\s*[=:]\s*[^\s"'<>;}\])]{8,}/g,
  },
  {
    type: "api_key_assignment",
    pattern: /\b(?:api_key|apikey|API_KEY|api-key)\s*[=:]\s*[^\s"'<>;}\])]{8,}/gi,
  },
  {
    type: "token_assignment",
    pattern: /\b(?:token|TOKEN|access_token|ACCESS_TOKEN|auth_token|AUTH_TOKEN)\s*[=:]\s*[A-Za-z0-9_\-.]{20,}/g,
  },
  {
    type: "generic_key_assignment",
    pattern: /\b[A-Za-z_]+[Kk]ey\s*[=:]\s*[A-Za-z0-9+/=_-]{32,}/g,
  },
  {
    type: "generic_token_assignment",
    pattern: /\b[A-Za-z_]+[Tt]oken\s*[=:]\s*[A-Za-z0-9+/=_-]{32,}/g,
  },
  {
    type: "connection_string",
    pattern: /\b(?:connection_string|connstr|CONNECTION_STRING)\s*[=:]\s*[^\s"'<>;}\])]{10,}/gi,
  },
];

const PII_PATTERNS: Array<{
  type: string;
  pattern: RegExp;
}> = [
  {
    type: "email",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    type: "ssn",
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  {
    type: "credit_card",
    pattern: /\b(?:\d[ -]*?){13,19}\b/g,
  },
  {
    type: "phone_us",
    pattern: /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
  },
];

function applyRedactions(
  text: string,
  patterns: Array<{ type: string; pattern: RegExp }>,
  replacement: string,
  existingRedactions: SanitizationResult["redactions"],
): string {
  let result = text;
  for (const { type, pattern } of patterns) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(result)) !== null) {
      const original = match[0];
      existingRedactions.push({ type, original, replaced: replacement });
    }
    result = result.replace(new RegExp(pattern.source, pattern.flags), replacement);
  }
  return result;
}

export function sanitizeInput(input: string, options?: SanitizeOptions): SanitizationResult {
  const redactions: SanitizationResult["redactions"] = [];
  const opts: Required<Omit<SanitizeOptions, "maxLength" | "allowedHTMLTags">> = {
    redactSecrets: options?.redactSecrets ?? true,
    redactPII: options?.redactPII ?? false,
    stripControlChars: options?.stripControlChars ?? true,
  };

  let sanitized = input;

  sanitized = sanitized.normalize(UNICODE_NORMALIZE_FORM);

  if (opts.stripControlChars) {
    const beforeControl = sanitized;
    sanitized = sanitized.replace(NULL_BYTE_REGEX, "");
    sanitized = sanitized.replace(CONTROL_CHAR_REGEX, "");
    if (sanitized !== beforeControl) {
      redactions.push({
        type: "control_chars",
        original: "<control chars removed>",
        replaced: "",
      });
    }
  }

  if (opts.redactSecrets) {
    sanitized = applyRedactions(sanitized, SECRET_PATTERNS, "[REDACTED]", redactions);
  }

  if (opts.redactPII) {
    sanitized = applyRedactions(sanitized, PII_PATTERNS, "[PII REDACTED]", redactions);
  }

  if (options?.maxLength !== undefined && sanitized.length > options.maxLength) {
    const truncated = sanitized.slice(0, options.maxLength);
    redactions.push({
      type: "max_length",
      original: `<${sanitized.length - options.maxLength} chars truncated>`,
      replaced: "",
    });
    sanitized = truncated;
  }

  return {
    sanitized,
    wasModified: redactions.length > 0,
    redactions,
  };
}

export function sanitizeOutput(output: string, options?: SanitizeOptions): SanitizationResult {
  const redactions: SanitizationResult["redactions"] = [];
  const opts: Required<Omit<SanitizeOptions, "maxLength" | "allowedHTMLTags">> = {
    redactSecrets: options?.redactSecrets ?? true,
    redactPII: options?.redactPII ?? true,
    stripControlChars: options?.stripControlChars ?? true,
  };

  let sanitized = output;

  const beforeAnsi = sanitized;
  sanitized = sanitized.replace(ANSI_ESCAPE_REGEX, "");
  if (sanitized !== beforeAnsi) {
    redactions.push({
      type: "ansi_escape",
      original: "<ANSI escape codes removed>",
      replaced: "",
    });
  }

  if (opts.stripControlChars) {
    const beforeControl = sanitized;
    sanitized = sanitized.replace(NULL_BYTE_REGEX, "");
    sanitized = sanitized.replace(CONTROL_CHAR_REGEX, "");
    if (sanitized !== beforeControl) {
      redactions.push({
        type: "control_chars",
        original: "<control chars removed>",
        replaced: "",
      });
    }
  }

  if (opts.redactSecrets) {
    sanitized = applyRedactions(sanitized, SECRET_PATTERNS, "[REDACTED]", redactions);
  }

  if (opts.redactPII) {
    sanitized = applyRedactions(sanitized, PII_PATTERNS, "[PII REDACTED]", redactions);
  }

  if (options?.maxLength !== undefined && sanitized.length > options.maxLength) {
    redactions.push({
      type: "max_length",
      original: `<${sanitized.length - options.maxLength} chars truncated>`,
      replaced: "",
    });
    sanitized = sanitized.slice(0, options.maxLength);
  }

  return {
    sanitized,
    wasModified: redactions.length > 0,
    redactions,
  };
}

export function sanitizeForSQL(input: string): string {
  let sanitized = input;

  sanitized = sanitized.replace(/--/g, "");
  sanitized = sanitized.replace(/\/\*[\s\S]*?\*\//g, "");
  sanitized = sanitized.replace(/;/g, "");
  sanitized = sanitized.replace(/'/g, "''");
  sanitized = sanitized.replace(/\\/g, "\\\\");

  return sanitized;
}

const HTML_ENTITY_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
};

const ALLOWED_TAG_REGEX_CACHE = new Map<string, RegExp>();

function buildAllowedTagRegex(allowedTags: string[]): RegExp {
  const key = allowedTags.sort().join(",");
  const cached = ALLOWED_TAG_REGEX_CACHE.get(key);
  if (cached) return cached;

  const tagNames = allowedTags.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const regex = new RegExp(
    `<(\\/?)(${tagNames})(\\s[^>]*)?\\/?>`,
    "gi",
  );
  ALLOWED_TAG_REGEX_CACHE.set(key, regex);
  return regex;
}

export function sanitizeForHTML(input: string, allowedTags?: string[]): string {
  let sanitized = input;

  if (allowedTags && allowedTags.length > 0) {
    const placeholderMap = new Map<string, string>();
    let counter = 0;

    sanitized = sanitized.replace(
      buildAllowedTagRegex(allowedTags),
      (match) => {
        const placeholder = `\x00TAG${counter}\x00`;
        placeholderMap.set(placeholder, match);
        counter++;
        return placeholder;
      },
    );

    sanitized = sanitized.replace(/[&<>"']/g, (char) => HTML_ENTITY_MAP[char] ?? char);

    for (const [placeholder, original] of placeholderMap) {
      sanitized = sanitized.replace(placeholder, original);
    }
  } else {
    sanitized = sanitized.replace(/[&<>"']/g, (char) => HTML_ENTITY_MAP[char] ?? char);
  }

  return sanitized;
}

const SHELL_METACHAR_REGEX = /[|;$`&<>()\\]/g;

export function sanitizeForShell(input: string): string {
  return input.replace(SHELL_METACHAR_REGEX, "\\$&");
}

export function redactSecrets(text: string): SanitizationResult {
  const redactions: SanitizationResult["redactions"] = [];
  const sanitized = applyRedactions(text, SECRET_PATTERNS, "[REDACTED]", redactions);

  return {
    sanitized,
    wasModified: redactions.length > 0,
    redactions,
  };
}
