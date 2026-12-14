import {
  AdoptionApplication,
  ChatMessage,
  MessageThread,
  Pet,
  UserProfile,
} from '../types/adoption';

const AUTH_TOKEN_KEY = 'warmpaw_auth_token_v1';

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Cache-Control')) {
    headers.set('Cache-Control', 'no-cache');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`/api${path}`, {
    ...init,
    cache: 'no-store',
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!res.ok) {
    throw new Error(data.error || data.message || `请求失败 (${res.status})`);
  }
  return data;
}

export interface BootstrapResponse {
  user: UserProfile & { selectedDistrict?: string };
  pets: Pet[];
  favoriteIds: string[];
  applications: AdoptionApplication[];
  messageThreads: MessageThread[];
  districts: string[];
}

export interface AuthResponse {
  token: string;
  user: UserProfile & { selectedDistrict?: string };
  favoriteIds: string[];
  applications: AdoptionApplication[];
  messageThreads: MessageThread[];
}

export const api = {
  fetchHealth() {
    return request<{
      ok: boolean;
      database: string;
      configured: boolean;
      connected: boolean;
      petsCount?: number;
      message?: string;
    }>('/health');
  },

  fetchBootstrap() {
    return request<BootstrapResponse>('/bootstrap');
  },

  sendAuthCode(phone: string) {
    return request<{ ok: boolean; message: string; devCode?: string }>('/auth/send-code', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },

  loginOrRegister(payload: {
    phone: string;
    code: string;
    name?: string;
    mode: 'login' | 'register';
    selectedDistrict?: string;
  }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },

  updateProfile(payload: { name?: string; phone?: string; selectedDistrict?: string }) {
    return request<{ user: UserProfile & { selectedDistrict?: string } }>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  toggleFavorite(petId: string) {
    return request<{ favorited: boolean; favoriteIds: string[] }>('/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ petId }),
    });
  },

  submitApplication(payload: { petId: string; housing: string; experience: string }) {
    return request<{ application: AdoptionApplication; thread: MessageThread }>('/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bookMeeting(payload: { petId: string; slot: string; note?: string }) {
    return request<{ application: AdoptionApplication; thread: MessageThread }>(
      '/applications/book-meeting',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  confirmMeeting(applicationId: string, slot: string) {
    return request<{ application: AdoptionApplication; thread: MessageThread }>(
      `/applications/${encodeURIComponent(applicationId)}/confirm-meeting`,
      {
        method: 'POST',
        body: JSON.stringify({ slot }),
      }
    );
  },

  completeAdoption(applicationId: string) {
    return request<{ application: AdoptionApplication; thread: MessageThread }>(
      `/applications/${encodeURIComponent(applicationId)}/complete`,
      {
        method: 'POST',
      }
    );
  },

  withdrawApplication(applicationId: string) {
    return request<{ ok: boolean }>(`/applications/${encodeURIComponent(applicationId)}`, {
      method: 'DELETE',
    });
  },

  ensureThreadForPet(petId: string) {
    return request<{ thread: MessageThread }>('/messages/threads/ensure', {
      method: 'POST',
      body: JSON.stringify({ petId }),
    });
  },

  markThreadAsRead(threadId: string) {
    return request<{ ok: boolean }>(`/messages/threads/${encodeURIComponent(threadId)}/read`, {
      method: 'POST',
    });
  },

  sendThreadMessage(threadId: string, content: string) {
    return request<{
      userMessage: ChatMessage;
      staffMessage: ChatMessage;
      thread: MessageThread;
    }>(`/messages/threads/${encodeURIComponent(threadId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  sendQuickPetMessage(petId: string, content: string) {
    return request<{
      userMessage: ChatMessage;
      staffMessage: ChatMessage;
      thread: MessageThread;
    }>(`/messages/pet/${encodeURIComponent(petId)}`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },
};
