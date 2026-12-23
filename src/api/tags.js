const BASE = 'http://localhost:3001/api';

const getToken = () => localStorage.getItem('kindora_token');

const headers = () => ({
  'Content-Type': 'application/json',
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

const handleResponse = async (res) => {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || data?.error || `Помилка ${res.status}`);
  return data;
};

// GET /api/tags — the whole tags dictionary: [{ id, name, slug, color }]
export const fetchTags = async () => {
  const res = await fetch(`${BASE}/tags`, { headers: headers() });
  return handleResponse(res);
};

// POST /api/projects/:projectId/tags  { tag_id }
export const addProjectTag = async (projectId, tagId) => {
  const res = await fetch(`${BASE}/projects/${projectId}/tags`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ tag_id: tagId }),
  });
  return handleResponse(res);
};

// DELETE /api/projects/:projectId/tags/:tagId
export const removeProjectTag = async (projectId, tagId) => {
  const res = await fetch(`${BASE}/projects/${projectId}/tags/${tagId}`, {
    method: 'DELETE',
    headers: headers(),
  });
  return handleResponse(res);
};
