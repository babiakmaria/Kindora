import React, { useState } from 'react';
import Button from '../components/common/Button';
import styles from './AuthPage.module.css';
import { register } from '../api/auth';

const STRENGTH_COLORS = ['#FF6B9D', '#FF6B9D', '#F59E0B', '#4CAF7D'];

const getStrength = (pw) => {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
};

const RegisterPage = ({ onNavigate, onLogin }) => {
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', password: '',
    role: 'volunteer',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await register({
        firstName: form.firstName,
        lastName:  form.lastName,
        email:     form.email,
        password:  form.password,
        role:      form.role,
      });
      // onLogin stores the session and opens "Мої проєкти". Calling onNavigate here
      // would still see currentUser as null and redirect to the login page.
      onLogin(data);
    } catch (err) {
      setError(err.message || 'Невідома помилка. Спробуйте ще раз.');
    } finally {
      setLoading(false);
    }
  };

  const strength = getStrength(form.password);
  const strengthLabels = ['', 'Слабкий', 'Середній — додайте символ', 'Надійний', 'Дуже надійний'];

  return (
    <div className={styles.wrap}>
      <div className={styles.blob1} />
      <div className={styles.blob2} />
      <div className={styles.blob3} />
      <div className={styles.blob4} />

      <div className={styles.card} style={{ maxWidth: 460 }}>
        <h1 className={styles.title}>Створіть акаунт</h1>
        <p className={styles.sub}>Приєднуйтесь до спільноти та починайте діяти</p>

        <form onSubmit={handleSubmit}>
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label className="input-label">Ім'я</label>
              <input className="input" name="firstName" placeholder="Анна"
                value={form.firstName} onChange={handleChange} required autoComplete="given-name" />
            </div>
            <div className={styles.formGroup}>
              <label className="input-label">Прізвище</label>
              <input className="input" name="lastName" placeholder="Коваленко"
                value={form.lastName} onChange={handleChange} required autoComplete="family-name" />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className="input-label">Електронна пошта</label>
            <input className="input" type="email" name="email" placeholder="ви@приклад.com"
              value={form.email} onChange={handleChange} required autoComplete="email" />
          </div>

          <div className={styles.formGroup}>
            <label className="input-label">Пароль</label>
            <input className="input" type="password" name="password" placeholder="Мін. 8 символів"
              value={form.password} onChange={handleChange} required autoComplete="new-password"
              minLength={8} />
            <div className={styles.strengthBar}>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={styles.strengthSegment}
                  style={{ background: i < strength ? STRENGTH_COLORS[strength - 1] : '#E5E7EB' }}
                />
              ))}
            </div>
            {form.password && (
              <p className={styles.strengthHint}>{strengthLabels[strength]}</p>
            )}
          </div>

          <div className={styles.formGroup}>
            <label className="input-label">Я приєднуюсь як</label>
            <div className={styles.roleRow}>
              {[
                { value: 'volunteer', label: 'Волонтер' },
                { value: 'admin',  label: 'Адміністратор' },
              ].map((opt) => (
                <div
                  key={opt.value}
                  className={`${styles.roleOption} ${form.role === opt.value ? styles.selected : ''}`}
                  onClick={() => setForm((prev) => ({ ...prev, role: opt.value }))}
                >
                  <div className={styles.roleOptionLabel}>{opt.label}</div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p style={{ fontSize: 13, color: '#EF4444', marginBottom: 12, fontWeight: 500 }}>
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" disabled={loading}
            style={{ width: '100%', justifyContent: 'center', fontSize: 15, padding: 13, borderRadius: 12 }}>
            {loading ? 'Створення акаунту…' : 'Створити акаунт'}
          </Button>
        </form>

        <p className={styles.switchLink}>
          Вже є акаунт?{' '}
          <span onClick={() => onNavigate('login')}>Увійти</span>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
