export type Config = {
  databaseUrl: string;
  baseUrl: string;
  sessionSecret: string;
  adminUsername: string;
  adminPasswordHash: string;
  /** Where "Request access" on the landing page sends mail; the button is hidden when unset. */
  accessRequestEmail?: string;
};

const REQUIRED = [
  "DATABASE_URL",
  "BASE_URL",
  "SESSION_SECRET",
  "ADMIN_USERNAME",
  "ADMIN_PASSWORD_HASH",
] as const;

export const MIN_SESSION_SECRET_LENGTH = 32;

/** Reads required environment variables; throws one clear error listing every problem. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const missing: string[] = REQUIRED.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. Copy .env.example to .env.`,
    );
  }
  const sessionSecret = (env.SESSION_SECRET as string).trim();
  if (sessionSecret.length < MIN_SESSION_SECRET_LENGTH) {
    throw new Error(`SESSION_SECRET must be at least ${MIN_SESSION_SECRET_LENGTH} characters.`);
  }
  const accessRequestEmail = env.ACCESS_REQUEST_EMAIL?.trim();
  return {
    databaseUrl: (env.DATABASE_URL as string).trim(),
    baseUrl: (env.BASE_URL as string).trim().replace(/\/+$/, ""),
    sessionSecret,
    adminUsername: (env.ADMIN_USERNAME as string).trim(),
    adminPasswordHash: (env.ADMIN_PASSWORD_HASH as string).trim(),
    ...(accessRequestEmail ? { accessRequestEmail } : {}),
  };
}

/** For tools that only touch the database (migrations) and must not need the other settings. */
export function loadDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "Missing required environment variable(s): DATABASE_URL. Copy .env.example to .env.",
    );
  }
  return url;
}

/** The mailto link for "Request access", or undefined when no address is set or it is malformed. */
export function accessRequestHref(email: string | undefined): string | undefined {
  const address = email?.trim();
  if (!address || !/^[^\s@<>,;?&]+@[^\s@<>,;?&]+\.[^\s@<>,;?&]+$/.test(address)) return undefined;
  return `mailto:${address}?subject=${encodeURIComponent("Brew access request")}`;
}
