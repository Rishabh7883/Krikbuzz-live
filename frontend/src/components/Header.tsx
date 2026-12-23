import { Link } from 'react-router';
import { useSession } from '../lib/session';

export function Header() {
  const { user, logout, openDialog } = useSession();
  return (
    <header className="header">
      <Link to="/" className="brand"><img src="/icon.svg" alt="" width="30" height="30" />Krikbuzz Live</Link>
      {user ? (
        <div className="who">
          <span className="who-name">{user.name}</span>
          <button className="button quiet" onClick={logout}>Log out</button>
        </div>
      ) : (
        <button className="button" onClick={openDialog}>Log in</button>
      )}
    </header>
  );
}
