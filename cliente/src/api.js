import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// El Access Token vive únicamente en memoria de ejecución (inmune a robo desde localStorage).
let accessTokenMemory = null;
let onSessionExpiredCallback = null;

export function setAccessToken(token) {
  accessTokenMemory = token;
}

export function getAccessToken() {
  return accessTokenMemory;
}

export function registerSessionExpiredHandler(fn) {
  onSessionExpiredCallback = fn;
}

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true // Permite enviar/recibir la cookie HttpOnly fisiofit_refresh
});

// Interceptor de petición: adjunta el Access Token desde memoria
api.interceptors.request.use(
  (config) => {
    if (accessTokenMemory) {
      config.headers['Authorization'] = `Bearer ${accessTokenMemory}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Cola para no lanzar múltiples peticiones /auth/refresh simultáneas si expira el token
let isRefreshing = false;
let pendingQueue = [];

function resolvePendingQueue(error, newToken = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(newToken);
    }
  });
  pendingQueue = [];
}

// Interceptor de respuesta: autorrenovación silenciosa ante 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    const isAuthRoute =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/registro') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/forgot-password') ||
      originalRequest?.url?.includes('/auth/reset-password');

    if (status === 401 && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshRes = await api.post('/auth/refresh');
        const nuevoToken = refreshRes.data.token;
        setAccessToken(nuevoToken);
        resolvePendingQueue(null, nuevoToken);

        originalRequest.headers['Authorization'] = `Bearer ${nuevoToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        resolvePendingQueue(refreshError, null);
        if (onSessionExpiredCallback) {
          onSessionExpiredCallback();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
