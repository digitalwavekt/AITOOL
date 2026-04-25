const API_URL = import.meta.env.VITE_API_URL;

// Get auth token from Supabase
const getToken = async () => {
  const { data: { session } } = await (
    await import('./supabase.js')
  ).supabase.auth.getSession();
  return session?.access_token;
};

// Standard API request
export const apiRequest = async (endpoint, options = {}) => {
  const token = await getToken();
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
};

// Streaming chat with Server-Sent Events
export const streamChat = async (body, onChunk, onDone, onError) => {
  const token = await getToken();
  try {
    const res = await fetch(`${API_URL}/api/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === 'delta') onChunk(data.content);
            else if (data.type === 'done') onDone(data);
            else if (data.type === 'session_created') onDone({ session_created: data.session_id });
            else if (data.type === 'error') onError(data.message);
          } catch (e) {
            // Ignore parse errors
          }
        }
      }
    }
  } catch (err) {
    onError(err.message);
  }
};

// API endpoints wrapper
export const api = {
  auth: {
    me: () => apiRequest('/api/auth/me'),
    usage: () => apiRequest('/api/auth/usage'),
    update: (data) => apiRequest('/api/auth/profile', { method: 'PUT', body: JSON.stringify(data) })
  },
  chat: {
    models: () => apiRequest('/api/chat/models'),
    send: (body, onChunk, onDone, onError) => streamChat(body, onChunk, onDone, onError)
  },
  projects: {
    list: () => apiRequest('/api/projects'),
    get: (id) => apiRequest(`/api/projects/${id}`),
    create: (data) => apiRequest('/api/projects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => apiRequest(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => apiRequest(`/api/projects/${id}`, { method: 'DELETE' })
  },
  history: {
    sessions: (params = {}) => apiRequest(`/api/history?${new URLSearchParams(params)}`),
    messages: (sessionId) => apiRequest(`/api/history/${sessionId}/messages`),
    delete: (sessionId) => apiRequest(`/api/history/${sessionId}`, { method: 'DELETE' }),
    rename: (sessionId, title) => apiRequest(`/api/history/${sessionId}/title`, {
      method: 'PUT',
      body: JSON.stringify({ title })
    })
  },
  subscription: {
    plans: () => apiRequest('/api/subscription/plans'),
    createOrder: (plan_id) => apiRequest('/api/subscription/create-order', {
      method: 'POST',
      body: JSON.stringify({ plan_id })
    }),
    payments: () => apiRequest('/api/subscription/my-payments')
  }
};
