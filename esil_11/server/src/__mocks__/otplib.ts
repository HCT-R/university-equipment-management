/**
 * Manual mock for otplib — avoids ESM import issues with @scure/base in Jest.
 */
export function generateSecret(): string {
  return 'MOCKSECRETBASE32AAAA';
}

export function generateURI(_opts: {
  issuer: string;
  label: string;
  secret: string;
}): string {
  return `otpauth://totp/${_opts.issuer}:${_opts.label}?secret=${_opts.secret}&issuer=${_opts.issuer}`;
}

export function verifySync(_opts: { token: string; secret: string }): { valid: boolean; delta: number } {
  return { valid: _opts.token === '000000', delta: 0 };
}

export function generateSync(_opts: { secret: string }): string {
  return '000000';
}
