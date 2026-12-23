import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Loads `.env` from the project working directory when present.
 * Variables already set in the shell take precedence over the file.
 */
export function loadLocalEnv(): void {
  const envFile = resolve(process.cwd(), '.env');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
}
