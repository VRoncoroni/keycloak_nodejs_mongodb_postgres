import { env, testUser } from './env';

async function adminToken(): Promise<string> {
  const response = await fetch(`${env.keycloakUrl}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: env.adminUsername,
      password: env.adminPassword,
    }),
  });
  if (!response.ok) throw new Error(`Admin login failed: ${response.status}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

/** (Re)creates the test user through the Keycloak admin REST API. */
export default async function globalSetup() {
  const token = await adminToken();
  const users = `${env.keycloakUrl}/admin/realms/${env.realm}/users`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const existing = (await (
    await fetch(`${users}?exact=true&username=${testUser.username}`, { headers })
  ).json()) as { id: string }[];
  for (const user of existing) {
    await fetch(`${users}/${user.id}`, { method: 'DELETE', headers });
  }

  const response = await fetch(users, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      username: testUser.username,
      firstName: testUser.firstName,
      lastName: testUser.lastName,
      email: testUser.email,
      emailVerified: true,
      enabled: true,
      credentials: [{ type: 'password', value: testUser.password, temporary: false }],
    }),
  });
  if (response.status !== 201) {
    throw new Error(`Unable to create the test user: ${response.status} ${await response.text()}`);
  }
}
