import { useEffect, useState } from 'react';
import WebApp from '@twa-dev/sdk';

type Reminder = {
  id: string;
  text: string;
  dueAt: string;
  sentAt: string | null;
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function App() {
  const [token, setToken] = useState<string | null>(
    () => window.localStorage.getItem('pingme_token'),
  );
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [text, setText] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Инициализация Telegram WebApp + логин
  useEffect(() => {
    // внутри Telegram это объект, в браузере при локальной отладке его может не быть
    try {
      WebApp.ready();
    } catch {
      // если не в Telegram, просто продолжаем
    }

    const doLogin = async () => {
      if (token) {
        await loadReminders(token);
        setReady(true);
        return;
      }

      const initData = WebApp.initData || '';
      if (!initData) {
        // для локальной разработки можно просто не логиниться
        setReady(true);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`${API_URL}/auth/telegram`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData }),
        });

        if (!res.ok) {
          throw new Error('Failed to auth');
        }

        const data = await res.json();

        const jwt = data.token as string;
        setToken(jwt);
        window.localStorage.setItem('pingme_token', jwt);

        await loadReminders(jwt);
      } catch (e: any) {
        setError(e.message || 'Auth error');
      } finally {
        setLoading(false);
        setReady(true);
      }
    };

    void doLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadReminders = async (jwt: string) => {
    const res = await fetch(`${API_URL}/reminders`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as Reminder[];
    setReminders(data);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Нет токена, авторизуйтесь через Telegram Mini App');
      return;
    }
    if (!text || !dueAt) {
      setError('Заполни текст и время');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/reminders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text,
          dueAt: new Date(dueAt).toISOString(),
        }),
      });

      if (!res.ok) {
        throw new Error('Не удалось создать напоминание');
      }

      setText('');
      setDueAt('');

      await loadReminders(token);
    } catch (e: any) {
      setError(e.message || 'Ошибка');
    } finally {
      setLoading(false);
    }
  };

  if (!ready) {
    return <div style={styles.container}>Запуск мини-приложения…</div>;
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>PingMe</h2>

      {error && <div style={styles.error}>{error}</div>}

      <form onSubmit={handleCreate} style={styles.form}>
        <input
          style={styles.input}
          placeholder="Что напомнить?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <input
          style={styles.input}
          type="datetime-local"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
        />
        <button style={styles.button} type="submit" disabled={loading}>
          {loading ? 'Сохраняю…' : 'Создать'}
        </button>
      </form>

      <div style={styles.list}>
        {reminders.length === 0 && (
          <div style={styles.empty}>Пока нет ни одного напоминания</div>
        )}
        {reminders.map((r) => (
          <div key={r.id} style={styles.item}>
            <div style={{ fontWeight: 500 }}>{r.text}</div>
            <div style={styles.meta}>
              {new Date(r.dueAt).toLocaleString()}
              {r.sentAt && ' · отправлено'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    padding: '16px',
    background: '#0f172a',
    color: '#e5e7eb',
    minHeight: '100vh',
  },
  title: {
    margin: 0,
    marginBottom: 16,
    fontSize: 20,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBottom: 16,
  },
  input: {
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid #334155',
    background: '#020617',
    color: '#e5e7eb',
  },
  button: {
    marginTop: 4,
    padding: '8px 10px',
    borderRadius: 8,
    border: 'none',
    background: '#22c55e',
    color: '#022c22',
    fontWeight: 600,
    cursor: 'pointer',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  item: {
    padding: '8px 10px',
    borderRadius: 8,
    background: '#020617',
    border: '1px solid #1e293b',
  },
  meta: {
    marginTop: 4,
    fontSize: 12,
    color: '#9ca3af',
  },
  empty: {
    fontSize: 14,
    color: '#6b7280',
  },
  error: {
    marginBottom: 12,
    padding: '8px 10px',
    borderRadius: 8,
    background: '#7f1d1d',
    color: '#fee2e2',
    fontSize: 13,
  },
};
