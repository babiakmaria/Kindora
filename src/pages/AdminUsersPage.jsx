import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from '../components/layout/Sidebar';
import Avatar  from '../components/common/Avatar';
import Button  from '../components/common/Button';
import Modal   from '../components/common/Modal';
import { fetchUsers, updateUser } from '../api/users';
import styles  from './AdminUsersPage.module.css';

const fullName = (u) => `${u.first_name} ${u.last_name}`;
const initials = (u) => `${u.first_name[0] ?? ''}${u.last_name[0] ?? ''}`.toUpperCase();

const formatDate = (date) =>
  new Date(date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });

// What the admin is about to do; every action is confirmed in a dialog
const ACTIONS = {
  promote: {
    title:  'Зробити адміністратором?',
    text:   (u) => `${fullName(u)} отримає доступ до аналітики й керування користувачами та зможе редагувати будь-який проєкт.`,
    label:  'Надати права',
    fields: { system_role: 'admin' },
  },
  demote: {
    title:  'Зробити волонтером?',
    text:   (u) => `${fullName(u)} втратить права адміністратора. Власні проєкти залишаться без змін.`,
    label:  'Забрати права',
    fields: { system_role: 'volunteer' },
  },
  block: {
    title:  'Заблокувати користувача?',
    text:   (u) => `${fullName(u)} не зможе користуватися платформою, поки ви не розблокуєте обліковий запис. Проєкти й внесок збережуться.`,
    label:  'Заблокувати',
    fields: { is_active: false },
  },
  unblock: {
    title:  'Розблокувати користувача?',
    text:   (u) => `${fullName(u)} знову зможе входити в систему.`,
    label:  'Розблокувати',
    fields: { is_active: true },
  },
};

const AdminUsersPage = ({ onNavigate, currentUser, onLogout }) => {
  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [query,   setQuery]   = useState('');

  const [pending,     setPending]     = useState(null); // { user, action }
  const [saving,      setSaving]      = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    fetchUsers()
      .then(setUsers)
      .catch((err) => setError(err.message || 'Не вдалося завантажити користувачів'))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => `${fullName(u)} ${u.email}`.toLowerCase().includes(q));
  }, [users, query]);

  const ask   = (user, action) => { setActionError(''); setPending({ user, action }); };
  const close = () => { if (!saving) setPending(null); };

  const handleConfirm = async () => {
    setSaving(true);
    setActionError('');
    try {
      const updated = await updateUser(pending.user.id, ACTIONS[pending.action].fields);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setPending(null);
    } catch (err) {
      setActionError(err.message || 'Не вдалося зберегти зміни');
    } finally {
      setSaving(false);
    }
  };

  const action = pending && ACTIONS[pending.action];

  return (
    <div className="app-layout">
      <Sidebar activePage="admin-users" onNavigate={onNavigate} currentUser={currentUser} onLogout={onLogout} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        <div className="main-content">
          <div className="page-header">
            <div>
              <div className="page-title">Користувачі</div>
              <div className="page-sub">Змінюйте ролі та блокуйте облікові записи</div>
            </div>
            <input
              className={`input ${styles.search}`}
              placeholder="Пошук за іменем або поштою…"
              aria-label="Пошук користувачів"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className={`section-card ${styles.tableCard}`}>
            {loading || error || visible.length === 0 ? (
              <p className={styles.message} style={error ? { color: '#EF4444' } : undefined}>
                {loading ? 'Завантаження…' : error || 'Нікого не знайдено'}
              </p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Користувач</th>
                    <th>Роль</th>
                    <th>Стан</th>
                    <th>Реєстрація</th>
                    <th aria-label="Дії" />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((u) => {
                    const isAdmin = u.system_role === 'admin';
                    return (
                      <tr key={u.id}>
                        <td>
                          <div className={styles.person}>
                            <Avatar initials={initials(u)} gradient={u.avatar_color} />
                            <div>
                              <div className={styles.name}>{fullName(u)}</div>
                              <div className={styles.email}>{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${isAdmin ? 'badge-pink' : 'badge-gray'}`}>
                            {isAdmin ? 'Адміністратор' : 'Волонтер'}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${u.is_active ? 'badge-green' : 'badge-amber'}`}>
                            {u.is_active ? 'Активний' : 'Заблокований'}
                          </span>
                        </td>
                        <td className={styles.date}>{formatDate(u.joined_at)}</td>
                        <td>
                          {u.id === currentUser?.id ? (
                            <div className={styles.self}>Це ви</div>
                          ) : (
                            <div className={styles.actions}>
                              <button className="btn btn-ghost btn-sm" onClick={() => ask(u, isAdmin ? 'demote' : 'promote')}>
                                {isAdmin ? 'Зробити волонтером' : 'Зробити адміністратором'}
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => ask(u, u.is_active ? 'block' : 'unblock')}>
                                {u.is_active ? 'Заблокувати' : 'Розблокувати'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={Boolean(pending)} onClose={close} title={action?.title} size="sm">
        {pending && (
          <>
            <p className={styles.confirmText}>{action.text(pending.user)}</p>
            {actionError && <p className={styles.confirmError}>{actionError}</p>}
            <div className={styles.confirmActions}>
              <Button variant="ghost" onClick={close}>Скасувати</Button>
              <Button variant="primary" disabled={saving} onClick={handleConfirm}>
                {saving ? 'Збереження…' : action.label}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};

export default AdminUsersPage;
