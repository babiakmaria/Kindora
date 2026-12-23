import React, { useState, useEffect } from 'react';
import './styles/globals.css';

import LandingPage         from './pages/LandingPage';
import LoginPage           from './pages/LoginPage';
import RegisterPage        from './pages/RegisterPage';
import ForgotPasswordPage  from './pages/ForgotPasswordPage';
import ResetPasswordPage   from './pages/ResetPasswordPage';
import ProjectsListPage    from './pages/ProjectsListPage';
import ProjectDetailPage   from './pages/ProjectDetailPage';
import ProfilePage         from './pages/ProfilePage';
import UserProfilePage     from './pages/UserProfilePage';
import AdminDashboard      from './pages/AdminDashboard';
import AnalyticsPage       from './pages/AnalyticsPage';
import AdminUsersPage      from './pages/AdminUsersPage';
import NotificationsPage   from './pages/NotificationsPage';
import MyProjectsPage      from './pages/MyProjectsPage';
import { PROJECTS }        from './data/data';
import { getMe }           from './api/auth';
import { fetchProjects, createProject, mapProject, updateProject, deleteProject } from './api/projects';
import { applyToProject } from './api/applications';

// ── Page registry ─────────────────────────────────────────
const PAGES = {
  landing:            LandingPage,
  login:              LoginPage,
  register:           RegisterPage,
  'forgot-password':  ForgotPasswordPage,
  'reset-password':   ResetPasswordPage,
  projects:           MyProjectsPage,
  explore:            ProjectsListPage,
  'project-detail':   ProjectDetailPage,
  profile:            ProfilePage,
  'user-profile':     UserProfilePage,
  admin:              AdminDashboard,
  'admin-analytics':  AnalyticsPage,
  'admin-users':      AdminUsersPage,
  notifications:      NotificationsPage,
};

// Pages that don't require authentication
const PUBLIC_PAGES = new Set(['landing', 'login', 'register', 'forgot-password', 'reset-password']);

// The link in the password reset email looks like http://site/#reset-password=<token>
const RESET_HASH = '#reset-password=';
const readResetToken = () =>
  (window.location.hash.startsWith(RESET_HASH) ? window.location.hash.slice(RESET_HASH.length) : null);

function App() {
  const [resetToken,       setResetToken]       = useState(readResetToken);
  const [page,             setPage]            = useState(resetToken !== null ? 'reset-password' : 'landing');
  const [previousPage,     setPreviousPage]     = useState('projects');
  const [selectedProject,  setSelectedProject]  = useState(null);
  const [selectedUser,     setSelectedUser]     = useState(null);
  const [profileSection,   setProfileSection]   = useState(null); // section to scroll to on the profile page

  // ── Auth state ─────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // ── Shared project state ───────────────────────────────
  // Start with mock data; replaced by API response once loaded
  const [projects,      setProjects]      = useState(PROJECTS);
  const [projectsReady, setProjectsReady] = useState(false);


  // ── Restore session on mount ───────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('kindora_token');
    if (!token) {
      setAuthLoading(false);
      return;
    }
    getMe()
      .then((user) => setCurrentUser(user))
      .catch(() => localStorage.removeItem('kindora_token'))
      .finally(() => setAuthLoading(false));
  }, []);

  // ── Reset link opened in a tab where the app is already running ──
  useEffect(() => {
    const handleHashChange = () => {
      const token = readResetToken();
      if (token === null) return;
      setResetToken(token);
      setPage('reset-password');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // ── Load projects from API once user is known ──────────
  useEffect(() => {
    if (authLoading) return; // wait until session is resolved
    fetchProjects()
      .then((rows) => {
        setProjects(rows.map((p) => mapProject(p, currentUser?.id)));
        setProjectsReady(true);
      })
      .catch(() => {
        // Backend not running — fall back to mock data silently
        setProjectsReady(true);
      });
  }, [authLoading, currentUser?.id]);

  // Refetch when a project list is opened, so that a decision on an application
  // shows up without signing in again.
  const refreshProjects = () => {
    fetchProjects()
      .then((rows) => setProjects(rows.map((p) => mapProject(p, currentUser?.id))))
      .catch(() => {});
  };

  // ── Auth handlers ──────────────────────────────────────
  const handleLogin = ({ token, user }) => {
    localStorage.setItem('kindora_token', token);
    setCurrentUser(user);
    // Login response lacks user_stats fields (total_hours, total_tasks, etc.)
    // Fetch the full stats row immediately so the profile page has correct data.
    getMe().then(setCurrentUser).catch(() => {});
    // Navigate directly here so we don't race against the currentUser state update.
    // If onNavigate were called from LoginPage it would still see currentUser as null.
    setPage('projects');
  };

  const handleUserUpdate = (updatedFields) => {
    setCurrentUser((prev) => ({ ...prev, ...updatedFields }));
  };

  const handleLogout = () => {
    localStorage.removeItem('kindora_token');
    setCurrentUser(null);
    setProjects(PROJECTS);
    setProjectsReady(false);
    setPage('landing');
  };

  // After a password reset the user signs in again with the new password
  const handlePasswordReset = () => {
    localStorage.removeItem('kindora_token');
    setCurrentUser(null);
  };

  // ── Navigation ─────────────────────────────────────────
  const navigate = (target, payload) => {
    // Leaving the reset page: remove the token from the address bar
    if (page === 'reset-password') {
      window.history.replaceState(null, '', window.location.pathname);
      setResetToken(null);
    }
    if (!PUBLIC_PAGES.has(target) && !currentUser) {
      setPage('login');
      return;
    }
    if (target === 'project-detail' && payload) {
      setSelectedProject(payload);
      setPreviousPage(page);
    }
    setProfileSection(target === 'profile' ? payload ?? null : null);
    if (target === 'user-profile' && payload) {
      setSelectedUser(payload);
    }
    // Refresh currentUser stats whenever the user opens their profile page
    // so that total_tasks / total_hours reflect any changes made since login.
    if (target === 'profile') {
      getMe().then(setCurrentUser).catch(() => {});
    }
    if (target === 'explore' || target === 'projects' || target === 'admin' || target === 'notifications') refreshProjects();
    if (PAGES[target]) setPage(target);
  };

  // ── Add project — calls API, maps response, updates state ─
  const handleAddProject = async (formData) => {
    try {
      const created = await createProject(formData);
      const mapped  = mapProject(created, currentUser?.id);
      // Creator is always joined to their own project
      setProjects((prev) => [{ ...mapped, joined: true }, ...prev]);
    } catch (err) {
      console.error('Не вдалося створити проєкт:', err.message);
      throw err; // re-throw so the modal can show the error
    }
  };

  // Local-only state sync (no API call) — used to keep card progress in sync with task list
  const handleSyncProject = (id, fields) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...fields } : p))
    );
  };

  // Joining goes through an application: the project creator has to approve it first
  const handleApply = async (id) => {
    const project = projects.find((p) => p.id === id);
    if (!project || project.joined) return;

    const setStatus = (applicationStatus) => setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, applicationStatus } : p))
    );

    setStatus('pending'); // optimistic update
    try {
      await applyToProject(id);
    } catch (err) {
      setStatus(project.applicationStatus); // revert on failure
      console.error('Не вдалося подати заявку:', err.message);
    }
  };

  const handleDeleteProject = async (id) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    try {
      await deleteProject(id);
    } catch (err) {
      console.error('Не вдалося видалити проєкт:', err.message);
    }
  };

  const handleUpdateProject = async (id, data) => {
    try {
      const updated = await updateProject(id, data);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                ...mapProject(updated, currentUser?.id),
                // keep joined flag since mapProject can't compute it without member query
                joined: p.joined,
              }
            : p
        )
      );
      // Sync selectedProject so project detail page reflects the new status
      setSelectedProject((prev) =>
        prev?.id === id
          ? {
              ...prev,
              title:  updated.title,
              desc:   updated.description || '',
              icon:   updated.icon,
              iconBg: updated.icon_bg,
              status: updated.status ?? data.status ?? prev.status,
            }
          : prev
      );
    } catch (err) {
      console.error('Не вдалося оновити проєкт:', err.message);
      throw err;
    }
  };

  if (authLoading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--bg)', color: 'var(--text2)', fontSize: 15,
      }}>
        Завантаження…
      </div>
    );
  }

  const CurrentPage = PAGES[page] || LandingPage;

  return (
    <CurrentPage
      onNavigate={navigate}
      projects={projects}
      onAddProject={handleAddProject}
      onApply={handleApply}
      onUpdateProject={handleUpdateProject}
      onDeleteProject={handleDeleteProject}
      onSyncProject={handleSyncProject}
      project={selectedProject}
      fromPage={previousPage}
      user={selectedUser}
      section={profileSection}
      currentUser={currentUser}
      resetToken={resetToken}
      onPasswordReset={handlePasswordReset}
      onLogin={handleLogin}
      onLogout={handleLogout}
      onUserUpdate={handleUserUpdate}
    />
  );
}

export default App;
