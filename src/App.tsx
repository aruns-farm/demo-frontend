import { useEffect, useState } from 'react';
import { api, ApiError, type AuthUser, type User, type Pagination } from './api';

type Tab = 'health' | 'auth' | 'users';

export default function App() {
  const [tab, setTab] = useState<Tab>('health');

  return (
    <main className="app">
      <header>
        <h1>lambda dev console</h1>
        <code className="api-url">api base: /api (proxied)</code>
      </header>

      <nav className="tabs">
        <TabButton active={tab === 'health'} onClick={() => setTab('health')}>health</TabButton>
        <TabButton active={tab === 'auth'} onClick={() => setTab('auth')}>auth</TabButton>
        <TabButton active={tab === 'users'} onClick={() => setTab('users')}>users</TabButton>
      </nav>

      {tab === 'health' && <HealthPanel />}
      {tab === 'auth' && <AuthPanel />}
      {tab === 'users' && <UsersPanel />}

      <footer>
        <span>edit src/App.tsx · backend in ../lambda-repo</span>
      </footer>
    </main>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button className={`tab ${active ? 'tab-active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

// ────────────────────────────────────────────────────────────
// Health
// ────────────────────────────────────────────────────────────
function HealthPanel() {
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'ok'; data: Awaited<ReturnType<typeof api.health>> }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  async function call() {
    setState({ kind: 'loading' });
    try {
      const data = await api.health();
      setState({ kind: 'ok', data });
    } catch (err) {
      setState({ kind: 'error', message: errorMessage(err) });
    }
  }

  return (
    <section className="panel">
      <div className="row">
        <span className="method">GET</span>
        <span className="path">/health</span>
        <button onClick={call} disabled={state.kind === 'loading'}>
          {state.kind === 'loading' ? '…' : 'send'}
        </button>
      </div>
      <ResponseView state={state} />
    </section>
  );
}

// ────────────────────────────────────────────────────────────
// Auth — login + /me
// ────────────────────────────────────────────────────────────
function AuthPanel() {
  const [email, setEmail] = useState('ada@example.com');
  const [password, setPassword] = useState('demo1234');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function login() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      setToken(res.token);
      setUser(res.user);
    } catch (err) {
      setError(errorMessage(err));
      setToken(null);
      setUser(null);
    } finally {
      setBusy(false);
    }
  }

  async function refreshMe() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.me(token);
      setUser(res.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setError(null);
  }

  return (
    <section className="panel">
      {!token ? (
        <div className="form">
          <div className="row">
            <span className="method">POST</span>
            <span className="path">/auth/login</span>
          </div>
          <div className="form-body">
            <label>
              email
              <input value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button onClick={login} disabled={busy}>
              {busy ? '…' : 'login'}
            </button>
            <div className="hint">try ada@example.com · alan@example.com · grace@example.com</div>
            {error && <pre className="err">{error}</pre>}
          </div>
        </div>
      ) : (
        <div className="form-body">
          <div className="row">
            <span className="method ok-method">200</span>
            <span className="path">signed in as {user?.email}</span>
            <button onClick={logout}>logout</button>
          </div>
          <div className="kv">
            <span className="k">id</span><span>{user?.id}</span>
            <span className="k">name</span><span>{user?.name}</span>
            <span className="k">role</span><span>{user?.role}</span>
          </div>
          <div className="token-row">
            <span className="dim">token</span>
            <code className="token">{token.slice(0, 32)}…</code>
          </div>
          <button onClick={refreshMe} disabled={busy}>
            {busy ? '…' : 'GET /auth/me'}
          </button>
          {error && <pre className="err">{error}</pre>}
        </div>
      )}
    </section>
  );
}

// ────────────────────────────────────────────────────────────
// Users — list + detail
// ────────────────────────────────────────────────────────────
function UsersPanel() {
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'member'>('all');
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listUsers(roleFilter === 'all' ? {} : { role: roleFilter })
      .then((res) => {
        if (cancelled) return;
        setUsers(res.data);
        setPagination(res.pagination);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [roleFilter]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    api
      .getUser(selectedId)
      .then((res) => !cancelled && setDetail(res.data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  return (
    <section className="panel">
      <div className="row">
        <span className="method">GET</span>
        <span className="path">/users</span>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'member')}
        >
          <option value="all">all roles</option>
          <option value="admin">admin</option>
          <option value="member">member</option>
        </select>
      </div>

      <div className="users-grid">
        <div className="users-list">
          {loading && <div className="dim p">loading…</div>}
          {!loading && users.length === 0 && <div className="dim p">no users</div>}
          {users.map((u) => (
            <button
              key={u.id}
              className={`user-row ${selectedId === u.id ? 'user-row-active' : ''}`}
              onClick={() => setSelectedId(u.id)}
            >
              <span className="user-name">{u.name}</span>
              <span className={`badge badge-${u.role}`}>{u.role}</span>
              <span className={`badge badge-${u.status}`}>{u.status}</span>
            </button>
          ))}
          {pagination && (
            <div className="dim small p">
              {pagination.total} total · showing {users.length}
            </div>
          )}
        </div>

        <div className="users-detail">
          {!selectedId && <div className="dim p">select a user to see details</div>}
          {selectedId && !detail && <div className="dim p">loading…</div>}
          {detail && (
            <div className="kv">
              <span className="k">id</span><span>{detail.id}</span>
              <span className="k">name</span><span>{detail.name}</span>
              <span className="k">email</span><span>{detail.email}</span>
              <span className="k">role</span><span>{detail.role}</span>
              <span className="k">status</span><span>{detail.status}</span>
              <span className="k">joined</span><span>{new Date(detail.joinedAt).toLocaleDateString()}</span>
            </div>
          )}
        </div>
      </div>

      {error && <pre className="err p">{error}</pre>}
    </section>
  );
}

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────
function ResponseView({
  state,
}: {
  state:
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'ok'; data: unknown }
    | { kind: 'error'; message: string };
}) {
  return (
    <div className="response">
      {state.kind === 'idle' && <span className="dim">no request sent</span>}
      {state.kind === 'loading' && <span className="dim">requesting…</span>}
      {state.kind === 'ok' && <pre className="ok">{JSON.stringify(state.data, null, 2)}</pre>}
      {state.kind === 'error' && <pre className="err">{state.message}</pre>}
    </div>
  );
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return `${err.status} · ${err.message}`;
  if (err instanceof Error) return err.message;
  return 'Unknown error';
}
