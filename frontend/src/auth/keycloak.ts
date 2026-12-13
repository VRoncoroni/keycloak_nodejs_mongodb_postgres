import Keycloak from 'keycloak-js';
import { config } from '../config';

/** Single Keycloak adapter instance shared by the whole application. */
export const keycloak = new Keycloak(config.keycloak);

/** Minimum validity (in seconds) a token must have before being sent to the API. */
const MIN_TOKEN_VALIDITY = 30;

/**
 * Initialises the adapter and redirects to the Keycloak login page when the user is not
 * authenticated. Uses the Authorization Code flow with PKCE.
 */
export async function initKeycloak(): Promise<boolean> {
  keycloak.onTokenExpired = () => {
    // Refresh proactively; on failure the next API call will trigger a new login.
    keycloak.updateToken(MIN_TOKEN_VALIDITY).catch(() => undefined);
  };
  return keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    // The session-status iframe relies on third-party cookies, blocked by modern browsers.
    checkLoginIframe: false,
  });
}

/** Returns a valid access token, refreshing it when it is about to expire. */
export async function getAccessToken(): Promise<string> {
  try {
    await keycloak.updateToken(MIN_TOKEN_VALIDITY);
  } catch {
    // The refresh token itself expired: the user has to log in again.
    await keycloak.login();
  }
  if (!keycloak.token) {
    throw new Error('Not authenticated');
  }
  return keycloak.token;
}

export function logout(): Promise<void> {
  return keycloak.logout({ redirectUri: window.location.origin });
}
