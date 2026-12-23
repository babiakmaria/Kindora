import React, { useState, useEffect } from 'react';
import Sidebar from '../components/layout/Sidebar';
import StatCard from '../components/common/StatCard';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import NewProjectModal from '../components/projects/NewProjectModal';
import styles from './AdminDashboard.module.css';
import { ProjectIcon } from '../utils/projectIcon';
import { fetchPlatformStats } from '../api/analytics';

const CATEGORY_COLORS = ['#4CAF7D', '#FF6B9D', '#F59E0B', '#8B5CF6', '#06B6D4', '#EF4444'];
const CIRCUMFERENCE = 2 * Math.PI * 36; // ≈ 226.2

// Build donut segments from category data
const buildDonutSegments = (categories) => {
  const total = categories.reduce((s, c) => s + c.value, 0);
  if (total === 0) return [];
  let offset = 0;
  return categories.map((cat, i) => {
    const pct   = Math.round((cat.value / total) * 100);
    const arc   = (cat.value / total) * CIRCUMFERENCE;
    const seg   = { label: cat.label, pct, value: cat.value, color: CATEGORY_COLORS[i % CATEGORY_COLORS.length], arc, offset };
    offset += arc;
    return seg;
  });
};

const ProgressCell = ({ pct, color }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <div style={{ flex: 1, height: 6, background: '#E5E7EB', borderRadius: 3 }}>
      <div style={{ width: `${pct}%`, height: 6, background: color, borderRadius: 3 }} />
    </div>
    <span style={{ fontSize: 11 }}>{pct}%</span>
  </div>
);

const TrendCell = ({ progress }) => {
  if (progress >= 70) return <span style={{ color: '#4CAF7D', fontWeight: 700, fontSize: 16 }}>↑</span>;
  if (progress <= 30) return <span style={{ color: '#EF4444', fontWeight: 700, fontSize: 16 }}>↓</span>;
  return <span style={{ color: '#F59E0B', fontWeight: 700, fontSize: 16 }}>→</span>;
};

// [{ label, value }] sorted from the largest group to the smallest
const countBy = (projects, getLabel) => {
  const counts = new Map();
  projects.forEach((p) => {
    const label = getLabel(p) || '—';
    counts.set(label, (counts.get(label) ?? 0) + 1);
  });
  return [...counts]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
};

const DonutCard = ({ title, segments }) => (
  <div className="section-card">
    <div className="section-head">
      <div className="section-title">{title}</div>
    </div>
    <div className={styles.donutWrap}>
      <svg width="100" height="100" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="36" fill="none" stroke="#F3F4F6" strokeWidth="14" />
        {segments.map((seg) => (
          <circle
            key={seg.label}
            cx="50" cy="50" r="36"
            fill="none"
            stroke={seg.color}
            strokeWidth="14"
            strokeDasharray={`${seg.arc} ${CIRCUMFERENCE}`}
            strokeDashoffset={-seg.offset}
            transform="rotate(-90 50 50)"
          />
        ))}
        <text x="50" y="54" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1A1A2E">
          {segments.reduce((sum, seg) => sum + seg.value, 0)}
        </text>
      </svg>
      <div className={styles.legend}>
        {segments.map((seg) => (
          <div key={seg.label} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: seg.color }} />
            {seg.label}: {seg.value} ({seg.pct}%)
          </div>
        ))}
        {segments.length === 0 && (
          <span style={{ fontSize: 12, color: '#9CA3AF' }}>Немає даних</span>
        )}
      </div>
    </div>
  </div>
);

// Platform-wide panel: unlike "Аналітика", it covers the projects of all users
const AdminDashboard = ({ onNavigate, projects = [], onAddProject, currentUser, onLogout }) => {
  const [platformStats, setPlatformStats] = useState(null);
  const [error,         setError]         = useState('');
  const [isModalOpen,   setModalOpen]     = useState(false);

  useEffect(() => {
    fetchPlatformStats()
      .then(setPlatformStats)
      .catch((err) => setError(err.message || 'Не вдалося завантажити показники'));
  }, []);

  const statCards = platformStats
    ? [
        {
          label:    'Всього проєктів',
          value:    platformStats.total_projects,
          icon:     'Folder',
          iconBg:   '#EAF7F0',
          trend:    '',
          trendDir: 'up',
        },
        {
          label:    'Активні користувачі',
          value:    platformStats.total_users,
          icon:     'Users',
          iconBg:   '#FFF0F6',
          trend:    '',
          trendDir: 'up',
        },
        {
          label:    'Заявки на розгляді',
          value:    platformStats.pending_applications,
          icon:     'ClipboardList',
          iconBg:   '#FFFBEA',
          trend:    '',
          trendDir: 'neutral',
        },
        {
          label:    'Відсоток завершення',
          value:    `${platformStats.completion_rate}%`,
          icon:     'CheckCircle',
          iconBg:   '#EAF7F0',
          trend:    '',
          trendDir: 'up',
        },
      ]
    : [];

  return (
    <div className="app-layout">
      <Sidebar activePage="admin" onNavigate={onNavigate} currentUser={currentUser} onLogout={onLogout} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        <div className="main-content">

          <div className="page-header">
            <div>
              <div className="page-title">Платформа</div>
              <div className="page-sub">Загальні показники та проєкти всіх користувачів</div>
            </div>
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              + Новий проєкт
            </Button>
          </div>

          {/* Stats */}
          <div className="stat-row" style={{ marginBottom: 24 }}>
            {error ? (
              <p style={{ fontSize: 13, color: '#EF4444', fontWeight: 500 }}>{error}</p>
            ) : !platformStats
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="stat-card" style={{ opacity: 0.4, height: 80 }} />
                ))
              : statCards.map((s) => <StatCard key={s.label} {...s} />)
            }
          </div>

          {/* Charts row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

            <DonutCard title="Проєкти за категорією" segments={buildDonutSegments(countBy(projects, (p) => p.category))} />
            <DonutCard title="Проєкти за статусом"   segments={buildDonutSegments(countBy(projects, (p) => p.statusLabel))} />
          </div>

          {/* Projects detail table */}
          <div className="section-card">
            <div className="section-head">
              <div className="section-title">Усі проєкти</div>
              <span style={{ fontSize: 12, color: '#9CA3AF' }}>Усього: {projects.length}</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Проєкт</th>
                    <th>Категорія</th>
                    <th>Статус</th>
                    <th>Волонтери</th>
                    <th>Активності</th>
                    <th>Прогрес</th>
                    <th>Тренд</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => onNavigate('project-detail', p)}>
                      <td className={styles.tdName}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ background: p.iconBg, width: 26, height: 26, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <ProjectIcon name={p.icon} bg={p.iconBg} size={14} />
                          </span>
                          {p.title}
                        </span>
                      </td>
                      <td style={{ color: '#6B7280', fontSize: 12 }}>{p.category || '—'}</td>
                      <td><Badge status={p.status} dot>{p.statusLabel}</Badge></td>
                      <td style={{ textAlign: 'center' }}>{p.members}</td>
                      <td style={{ textAlign: 'center' }}>{p.activityCount}</td>
                      <td style={{ minWidth: 140 }}>
                        <ProgressCell
                          pct={p.progress}
                          color={
                            p.status === 'completed'   ? '#9CA3AF' :
                            p.status === 'in_progress' ? '#F59E0B' :
                            p.status === 'new'         ? '#FF6B9D' : '#4CAF7D'
                          }
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <TrendCell progress={p.progress} />
                      </td>
                    </tr>
                  ))}
                  {projects.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: '#9CA3AF', padding: 32 }}>
                        Проєкти відсутні
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

      <NewProjectModal
        isOpen={isModalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={onAddProject}
        currentUser={currentUser}
      />
    </div>
  );
};

export default AdminDashboard;
