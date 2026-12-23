import React, { useState, useEffect } from 'react';
import Button from '../components/common/Button';
import styles from './AuthPage.module.css';
import { verifyResetToken, resetPassword } from '../api/auth';

const STRENGTH_COLORS = ['#FF6B9D', '#FF6B9D', '#F59E0B', '#4CAF7D'];
const STRENGTH_LABELS = ['', 'Слабкий', 'Середній — додайте символ', 'Надійний', 'Дуже надійний'];

const getStrength = (pw) => {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
};

const fullBtn     = { width: '100%', justifyContent: 'center', fontSize: 15, padding: 13, borderRadius: 12 };
const errorText   = { fontSize: 12, color: '#EF4444', marginTop: 6, fontWeight: 500 };
const errorBorder = { borderColor: '#EF4444', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' };

// Screens without a form: [title, text, button label, button target]
const MESSAGES = {
  expired: ['Посилання застаріло', 'Воно чинне лише 24 години після надсилання.', 'Отримати нове посилання', 'forgot-password'],
  used:    ['Посилання вже не діє', 'Його вже використали або ви отримали новіше. Кожне посилання працює лише один раз.', 'Отримати нове посилання', 'forgot-password'],
  invalid: ['Недійсне посилання', 'Перевірте, чи скопійовано його повністю, або створіть нове.', 'Отримати нове посилання', 'forgot-password'],
  success: ['Пароль змінено', 'Тепер можна увійти з новим паролем.', 'Увійти до акаунту', 'login'],
};

const ResetPasswordPage = ({ onNavigate, resetToken, onPasswordReset }) => {
  // 'checking' | 'error' | 'valid' | 'expired' | 'used' | 'invalid' | 'success'
  const [status,   setStatus]   = useState('checking');
  const [form,     setForm]     = useState({ password: '', confirm: '' });
  const [errors,   setErrors]   = useState({});
  const [apiError, setApiError] = useState('');
  const [loading,  setLoading]  = useState(false);

  // Check the link before showing the form
  useEffect(() => {
    let active = true;
    setStatus('checking');
    if (!resetToken) { setStatus('invalid'); return undefined; }
    verifyResetToken(resetToken)
      .then((res) => { if (active) setStatus(res.status); })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [resetToken]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.password.length < 8)       errs.password = 'Пароль має містити щонайменше 8 символів';
    if (!form.confirm)                  errs.confirm  = 'Підтвердіть пароль';
    else if (form.password !== form.confirm) errs.confirm = 'Паролі не збігаються';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    setApiError('');
    try {
      await resetPassword({ token: resetToken, password: form.password });
      onPasswordReset();
      setStatus('success');
    } catch (err) {
      setApiError(err.message || 'Невідома помилка. Спробуйте ще раз.');
    } finally {
      setLoading(false);
    }
  };

  const strength = getStrength(form.password);
  const message  = MESSAGES[status];

  return (
    <div className={styles.wrap}>
      <div className={styles.blobFp1} />
      <div className={styles.blobFp2} />
      <div className={styles.blobFp3} />

      <div className={styles.card}>
        {status === 'checking' && (
          <p className={styles.sub} style={{ marginBottom: 0 }}>Перевіряємо посилання…</p>
        )}

        {status === 'error' && (
          <>
            <h1 className={styles.title}>Не вдалося перевірити посилання</h1>
            <p className={styles.sub}>Сервер не відповідає. Спробуйте трохи пізніше.</p>
            <Button variant="primary" style={fullBtn} onClick={() => window.location.reload()}>
              Спробувати ще раз
            </Button>
          </>
        )}

        {message && (
          <>
            <h1 className={styles.title}>{message[0]}</h1>
            <p className={styles.sub}>{message[1]}</p>
            <Button variant="primary" style={fullBtn} onClick={() => onNavigate(message[3])}>
              {message[2]}
            </Button>
            {status !== 'success' && (
              <p className={styles.switchLink}>
                <span onClick={() => onNavigate('login')}>Повернутися до входу</span>
              </p>
            )}
          </>
        )}

        {status === 'valid' && (
          <>
            <h1 className={styles.title}>Новий пароль</h1>
            <p className={styles.sub}>Введіть новий пароль для вашого акаунту</p>

            <form onSubmit={handleSubmit} noValidate>
              <div className={styles.formGroup}>
                <label className="input-label" htmlFor="reset-password">Новий пароль</label>
                <input
                  id="reset-password"
                  className="input"
                  type="password"
                  name="password"
                  placeholder="Мін. 8 символів"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  autoFocus
                  style={errors.password ? errorBorder : {}}
                />
                <div className={styles.strengthBar}>
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={styles.strengthSegment}
                      style={{ background: i < strength ? STRENGTH_COLORS[strength - 1] : '#E5E7EB' }}
                    />
                  ))}
                </div>
                {form.password && <p className={styles.strengthHint}>{STRENGTH_LABELS[strength]}</p>}
                {errors.password && <p style={errorText}>{errors.password}</p>}
              </div>

              <div className={styles.formGroup}>
                <label className="input-label" htmlFor="reset-confirm">Підтвердіть пароль</label>
                <input
                  id="reset-confirm"
                  className="input"
                  type="password"
                  name="confirm"
                  placeholder="Повторіть пароль"
                  value={form.confirm}
                  onChange={handleChange}
                  autoComplete="new-password"
                  style={errors.confirm ? errorBorder : {}}
                />
                {errors.confirm && <p style={errorText}>{errors.confirm}</p>}
              </div>

              {apiError && (
                <p style={{ fontSize: 13, color: '#EF4444', marginBottom: 12, fontWeight: 500 }}>{apiError}</p>
              )}

              <Button type="submit" variant="primary" disabled={loading} style={fullBtn}>
                {loading ? 'Збереження…' : 'Зберегти пароль'}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
