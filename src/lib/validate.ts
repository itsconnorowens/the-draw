const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A lowercased, trimmed address, or null when it can't be one. */
export function normalizeEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export const NAME_MAX_LENGTH = 60;

/** A display name with spaces tidied, or null when blank or longer than 60 characters. */
export function cleanName(input: string): string | null {
  const name = input.trim().replace(/\s+/g, " ");
  return name.length > 0 && name.length <= NAME_MAX_LENGTH ? name : null;
}
