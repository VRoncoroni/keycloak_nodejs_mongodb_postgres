import { logout } from './auth/keycloak';
import { ItemsPage } from './components/ItemsPage';

interface AppProps {
  userName?: string;
}

export function App({ userName }: AppProps) {
  return (
    <main className="app">
      <h1>React List App</h1>
      {userName && <h2 className="user-name">{userName}</h2>}
      <ItemsPage />
      <button type="button" className="logout" onClick={() => void logout()}>
        Logout
      </button>
    </main>
  );
}
