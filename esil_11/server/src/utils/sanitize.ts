/**
 * Input sanitization utilities — defense-in-depth layer.
 *
 * Prisma already uses parameterized queries, so SQL injection through the ORM
 * is not possible. These checks exist to:
 *  1. Reject obviously malicious input early (fail-fast).
 *  2. Prevent XSS if a value is ever rendered in HTML (e.g. PDF templates).
 *  3. Log/alert on suspicious activity.
 */

// ---- Dangerous SQL patterns ----
// Matches common SQL injection keywords when they appear as standalone tokens
// (word boundaries prevent false positives like "description" containing "drop").
const SQL_INJECTION_PATTERNS = [
  /\b(DROP|ALTER|TRUNCATE|CREATE|EXEC|EXECUTE)\s+(TABLE|DATABASE|INDEX|SCHEMA|PROCEDURE|FUNCTION)/i,
  /\b(DELETE|INSERT|UPDATE)\s+FROM\b/i,
  /\bUNION\s+(ALL\s+)?SELECT\b/i,
  /\bSELECT\s+.+\s+FROM\s+/i,
  /;\s*(DROP|DELETE|INSERT|UPDATE|ALTER|TRUNCATE|CREATE|EXEC)/i,
  /--\s*$/m,                            // SQL line comment at end
  /\/\*[\s\S]*?\*\//,                   // SQL block comment
  /\b(xp_|sp_)(cmdshell|executesql)/i,  // MSSQL dangerous procs
  /\bWAITFOR\s+DELAY\b/i,              // time-based blind SQLi
  /\bBENCHMARK\s*\(/i,                 // MySQL time-based
  /\bSLEEP\s*\(/i,                     // MySQL time-based
  /\bLOAD_FILE\s*\(/i,                 // MySQL file read
  /\bINTO\s+(OUT|DUMP)FILE\b/i,        // MySQL file write
  /\bINFORMATION_SCHEMA\b/i,           // schema enumeration
  /\bpg_sleep\s*\(/i,                  // PostgreSQL time-based
];

// ---- OS command injection patterns ----
const COMMAND_INJECTION_PATTERNS = [
  /[;&|`$].*\b(rm|del|format|shutdown|reboot|kill|wget|curl|nc|ncat|bash|sh|cmd|powershell)\b/i,
  /\$\(.*\)/,                           // $(command)
  /`[^`]+`/,                            // `command`
  /\|\s*\w/,                            // pipe to command
];

// ---- XSS patterns ----
const XSS_PATTERNS = [
  /<script[\s>]/i,
  /javascript\s*:/i,
  /on(error|load|click|mouseover|focus|blur|submit|change|input)\s*=/i,
  /<iframe[\s>]/i,
  /<object[\s>]/i,
  /<embed[\s>]/i,
  /<svg[\s>].*?on\w+\s*=/i,
];

export interface SanitizeResult {
  safe: boolean;
  reason?: string;
  pattern?: string;
}

function testPatterns(value: string, patterns: RegExp[], category: string): SanitizeResult | null {
  for (const pattern of patterns) {
    if (pattern.test(value)) {
      return {
        safe: false,
        reason: category,
        pattern: pattern.source,
      };
    }
  }
  return null;
}

/**
 * Check a single string value for dangerous patterns.
 * Returns { safe: true } or { safe: false, reason, pattern }.
 */
export function checkDangerousInput(value: string): SanitizeResult {
  if (typeof value !== 'string') return { safe: true };

  const sqlCheck = testPatterns(value, SQL_INJECTION_PATTERNS, 'SQL injection pattern detected');
  if (sqlCheck) return sqlCheck;

  const cmdCheck = testPatterns(value, COMMAND_INJECTION_PATTERNS, 'Command injection pattern detected');
  if (cmdCheck) return cmdCheck;

  const xssCheck = testPatterns(value, XSS_PATTERNS, 'XSS pattern detected');
  if (xssCheck) return xssCheck;

  return { safe: true };
}

/**
 * Recursively check all string values in an object/array.
 * Returns the first failure or { safe: true }.
 */
export function checkObjectForDangerousInput(obj: unknown, path = ''): SanitizeResult {
  if (typeof obj === 'string') {
    const result = checkDangerousInput(obj);
    if (!result.safe) {
      return { ...result, reason: `${result.reason} in field "${path}"` };
    }
  } else if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const result = checkObjectForDangerousInput(obj[i], `${path}[${i}]`);
      if (!result.safe) return result;
    }
  } else if (obj !== null && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      // Skip password fields — they can legitimately contain special chars
      if (key === 'password' || key === 'newPassword') continue;
      const result = checkObjectForDangerousInput(value, path ? `${path}.${key}` : key);
      if (!result.safe) return result;
    }
  }
  return { safe: true };
}

/**
 * Zod refinement: rejects strings containing dangerous patterns.
 * Usage: z.string().refine(safeString, { message: '...' })
 */
export function safeString(value: string): boolean {
  return checkDangerousInput(value).safe;
}

/** Error message for Zod refinement */
export const SAFE_STRING_MESSAGE = 'Введены недопустимые символы или выражения';
