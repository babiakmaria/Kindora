const BASE = 'http://localhost:3001/api';

const getToken = () => localStorage.getItem('kindora_token');

const headers = () => ({
  'Content-Type': 'application/json',
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

const handleResponse = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || data?.error || `Помилка ${res.status}`);
  return data;
};

// POST /api/applications  { project_id }
export const applyToProject = async (projectId) => {
  const res = await fetch(`${BASE}/applications`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ project_id: projectId }),
  });
  return handleResponse(res);
};

// GET /api/applications/incoming — pending applications to projects I created
export const fetchIncomingApplications = async () => {
  const res = await fetch(`${BASE}/applications/incoming`, { headers: headers() });
  return handleResponse(res);
};

// PATCH /api/applications/:id  { status: 'approved' | 'rejected' }
export const reviewApplication = async (id, status) => {
  const res = await fetch(`${BASE}/applications/${id}`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify({ status }),
  });
  return handleResponse(res);
};
