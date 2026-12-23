import React, { useState, useEffect } from 'react';
import Button from '../components/common/Button';
import styles from './AuthPage.module.css';
import { forgotPassword } from '../api/auth';

const RESEND_DELAY = 60; // seconds; the server sends at most one email per minute

const fullBtn = { width: '100%', justifyContent: 'center', fontSize: 15, padding: 13, borderRadius: 12 };

const ForgotPasswordPage = ({ onNavigate }) => {
  const [email,    setEmail]    = useState('');
  const [error,    setError]    = useState('');
  const [step,     setStep]     = useState('form'); // 'form' | 'sent'
  const [loading,  setLoading]  = useState(false);
  const [waitLeft, setWaitLeft] = useState(0);

  // Countdown until the email can be sent again
  useEffect(() => {
    if (waitLeft <= 0) return undefined;
    const timer = setTimeout(() => setWaitLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitLeft]);

  const send = async () => {
    setLoading(true);
    setError('');
    try {
      await forgotPassword({ email: email.trim() });
      setStep('sent');
      setWaitLeft(RESEND_DELAY);
    } catch (err) {
      setError(err.message || 'Невідома помилка. Спробуйте ще раз.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) { setError('Введіть адресу електронної пошти'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Некоректний формат електронної пошти');
      return;
    }
    send();
  };

  const errorText = error && (
    <p style={{ fontSize: 12, color: '#EF4444', marginTop: 6, fontWeight: 500 }}>{error}</p>
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.blobFp1} />
      <div className={styles.blobFp2} />
      <div className={styles.blobFp3} />

      {step === 'sent' ? (
        <div className={styles.card}>
          <h1 className={styles.title}>Перевірте пошту</h1>
          <p className={styles.sub} style={{ marginBottom: 20 }}>
            Якщо акаунт із такою адресою існує, ми надіслали посилання на{' '}
            <strong style={{ color: 'var(--text1)', overflowWrap: 'anywhere' }}>{email.trim()}</strong>
          </p>

          <div style={{
            border: '1px solid var(--pk2)', borderRadius: 12, padding: '14px 16px', marginBottom: 20,
            fontSize: 13, color: 'var(--text2)', lineHeight: 1.6,
          }}>
            Посилання чинне <strong>24 години</strong> і працює один раз.
            Якщо листа немає, перевірте папку «Спам».
          </div>

          <Button variant="primary" style={fullBtn} onClick={() => onNavigate('login')}>
            Повернутися до входу
          </Button>

          <p className={styles.switchLink}>
            Не отримали лист?{' '}
            {waitLeft > 0
              ? `Повторити можна через ${waitLeft} с`
              : <span onClick={loading ? undefined : send}>{loading ? 'Надсилання…' : 'Надіслати повторно'}</span>}
          </p>
          <p className={styles.switchLink} style={{ marginTop: 8 }}>
            <span onClick={() => { setStep('form'); setError(''); }}>Змінити адресу</span>
          </p>
          {errorText}
        </div>
      ) : (
        <div className={styles.card}>
          <h1 className={styles.title}>Відновити пароль</h1>
          <p className={styles.sub}>Введіть email, і ми надішлемо посилання для зміни пароля</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.formGroup}>
              <label className="input-label" htmlFor="forgot-email">Електронна пошта</label>
              <input
                id="forgot-email"
                className="input"
                type="email"
                placeholder="ви@приклад.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                style={error ? { borderColor: '#EF4444', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' } : {}}
                autoFocus
                autoComplete="email"
              />
              {errorText}
            </div>

            <Button type="submit" variant="primary" disabled={loading} style={fullBtn}>
              {loading ? 'Надсилання…' : 'Надіслати посилання'}
            </Button>
          </form>

          <p className={styles.switchLink}>
            Згадали пароль?{' '}
            <span onClick={() => onNavigate('login')}>Увійти</span>
          </p>
        </div>
      )}
    </div>
  );
};

export default ForgotPasswordPage;
