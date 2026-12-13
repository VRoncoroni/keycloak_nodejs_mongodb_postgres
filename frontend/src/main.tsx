import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastContainer } from 'react-toastify';
import { App } from './App';
import { initKeycloak, keycloak } from './auth/keycloak';
import './index.css';

const root = createRoot(document.getElementById('root')!);

// Authenticate before rendering: `login-required` redirects to Keycloak when needed.
// Doing it once, outside React, avoids double initialisation in StrictMode.
try {
  await initKeycloak();
  root.render(
    <StrictMode>
      <App
        userName={keycloak.tokenParsed?.given_name ?? keycloak.tokenParsed?.preferred_username}
      />
      <ToastContainer position="top-right" autoClose={3000} />
    </StrictMode>,
  );
} catch (error) {
  console.error('Keycloak initialisation failed', error);
  root.render(
    <main className="app" role="alert">
      <h1>Authentication unavailable</h1>
      <p>The authentication server could not be reached. Please try again later.</p>
    </main>,
  );
}
