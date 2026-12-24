/** Safe to import in client components. The server enforces it in lib/auth.ts and the admin user actions. */
export const MIN_PASSWORD_LENGTH = 10;
export const PASSWORD_RULE = `Password must be at least ${MIN_PASSWORD_LENGTH} characters and include a letter and a number`;

export const isAllowedPassword = (password: string) =>
  password.length >= MIN_PASSWORD_LENGTH && /[A-Za-z]/.test(password) && /\d/.test(password);
