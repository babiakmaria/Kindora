import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import styles from './NewProjectModal.module.css';
import { ICON_OPTIONS, ICON_BG_MAP, ProjectIcon } from '../../utils/projectIcon';

const TITLE_MIN = 3;
const TITLE_MAX = 255;

const validateTitle = (title) => {
  if (!title.trim()) return 'Назва проєкту обовʼязкова.';
  if (title.trim().length < TITLE_MIN) return `Назва проєкту має містити щонайменше ${TITLE_MIN} символи.`;
  return '';
};

const toForm = (project) => ({
  title:       project.title || '',
  description: project.desc  || '',
  icon:        project.icon,
  iconBg:      project.iconBg,
});

// onSubmit receives API-shaped fields and must reject on failure
const EditProjectModal = ({ isOpen, onClose, onSubmit, project }) => {
  const [form,       setForm]       = useState(() => toForm(project));
  const [titleError, setTitleError] = useState('');
  const [apiError,   setApiError]   = useState('');
  const [saving,     setSaving]     = useState(false);

  // Start from the current project data every time the modal opens
  useEffect(() => {
    if (!isOpen) return;
    setForm(toForm(project));
    setTitleError('');
    setApiError('');
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === 'title' && titleError) setTitleError(validateTitle(value));
    setApiError('');
  };

  const handleIconSelect = (name) => {
    setForm((prev) => ({ ...prev, icon: name, iconBg: ICON_BG_MAP[name] || '#EAF7F0' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const error = validateTitle(form.title);
    if (error) { setTitleError(error); return; }

    setSaving(true);
    setApiError('');
    try {
      await onSubmit({
        title:       form.title.trim(),
        description: form.description.trim(),
        icon:        form.icon,
        icon_bg:     form.iconBg,
      });
      onClose();
    } catch (err) {
      setApiError(err.message || 'Не вдалося зберегти зміни. Спробуйте ще раз.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Редагувати проєкт" size="md">
      <form onSubmit={handleSubmit} noValidate>

        {/* Icon picker */}
        <div className={styles.field}>
          <label className={styles.label}>Іконка проєкту</label>
          <div className={styles.iconGrid}>
            {ICON_OPTIONS.map(({ name, bg }) => (
              <button
                key={name}
                type="button"
                className={`${styles.iconBtn} ${form.icon === name ? styles.iconBtnSelected : ''}`}
                style={{ background: form.icon === name ? bg : undefined }}
                onClick={() => handleIconSelect(name)}
                aria-label={`Обрати іконку ${name}`}
                aria-pressed={form.icon === name}
              >
                <ProjectIcon name={name} bg={form.icon === name ? bg : '#F3F4F6'} size={18} />
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div className={styles.field}>
          <label className={styles.label} htmlFor="edit-proj-title">
            Назва проєкту <span className={styles.required}>*</span>
          </label>
          <input
            id="edit-proj-title"
            name="title"
            className={`input ${titleError ? styles.inputError : ''}`}
            value={form.title}
            onChange={handleChange}
            maxLength={TITLE_MAX}
            autoFocus
          />
          {titleError && <p className={styles.errorMsg}>{titleError}</p>}
        </div>

        {/* Description */}
        <div className={styles.field}>
          <label className={styles.label} htmlFor="edit-proj-desc">
            Опис <span className={styles.optional}>(необов'язково)</span>
          </label>
          <textarea
            id="edit-proj-desc"
            name="description"
            className="input"
            placeholder="Короткий опис мети та діяльності проєкту"
            value={form.description}
            onChange={handleChange}
            rows={3}
            style={{ resize: 'vertical', minHeight: 72 }}
          />
        </div>

        {apiError && (
          <p style={{ fontSize: 13, color: '#EF4444', marginBottom: 12, fontWeight: 500 }}>
            {apiError}
          </p>
        )}

        {/* Actions */}
        <div className={styles.actions}>
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Скасувати
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Збереження…' : 'Зберегти'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default EditProjectModal;
