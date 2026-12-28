// Settings, from environment variables.
import type { HevyCredentials } from './accounts.ts';

/** On the internet. Refuses to start half configured, because that would expose someone's data. */
export function publicSettings(env = process.env): { origin: string } | null {
  const address = env.PUBLIC_URL || env.RENDER_EXTERNAL_URL; // Render sets the second one itself
  if (!address) return null;
  const url = new URL(address);
  if (url.protocol !== 'https:') throw new Error('PUBLIC_URL must start with https://');
  // With neither Hevy setting, only the made-up example is shown. One without the other is a mistake.
  const signIn = env.HEVY_CLIENT_ID || env.HEVY_CLIENT_SECRET ? ['HEVY_CLIENT_ID', 'HEVY_CLIENT_SECRET'] : [];
  const missing = [...signIn, 'CONTACT', 'HOSTING'].filter((name) => !env[name]);
  if (missing.length) throw new Error(`A public server also needs: ${missing.join(', ')}`);
  return { origin: url.origin };
}

/** Set both to switch from your own API key to "Connect Hevy" sign-in. */
export function hevyCredentials(port: number, env = process.env): HevyCredentials | null {
  const clientId = env.HEVY_CLIENT_ID;
  const clientSecret = env.HEVY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri: env.HEVY_REDIRECT_URI || `${publicSettings(env)?.origin ?? `http://localhost:${port}`}/callback/hevy` };
}
