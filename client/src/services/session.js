import api from './api.js';

// A slow restore or 401 from a previous session must not overwrite a new login.
export function createSession(client) {
  let revision = 0;
  let state = { user: null, loading: true, unavailable: false };
  const listeners = new Set();
  function publish(changes) {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }
  client.interceptors.request.use(config => {
    config.sessionRevision ??= revision;
    return config;
  });
  client.interceptors.response.use(undefined, error => {
    if (!error.config?.signal?.aborted && error.response?.status === 401 && error.config?.sessionRevision === revision &&
        !['/users/login', '/users/signup', '/users/updateMyPassword'].includes(error.config.url)) {
      revision++;
      publish({ user: null, unavailable: false, loading: false });
    }
    return Promise.reject(error);
  });
  async function restore() {
    const current = ++revision;
    publish({ loading: true });
    try {
      const res = await client.get('/users/me', { sessionRevision: current });
      if (revision === current) publish({ user: res.data.data.data, unavailable: false });
    } catch (error) {
      if (revision === current) publish({ unavailable: error.response?.status !== 401 });
    } finally {
      if (revision === current) publish({ loading: false });
    }
  }
  async function updateSession(method, path, data, signal) {
    const signingIn = method === 'post' || path.startsWith('/users/resetPassword/');
    const wasRestoring = state.loading;
    const current = signingIn ? ++revision : revision;
    let res;
    try {
      res = await client[method](path, data, { signal, sessionRevision: current });
    } catch (err) {
      if (signingIn && wasRestoring && current === revision) void restore();
      throw err;
    }
    if (signal?.aborted || revision !== current) throw new DOMException("Session changed.", "AbortError");
    revision++;
    publish({ user: res.data.data.user, loading: false, unavailable: false });
    return state.user;
  }
  return {
    snapshot: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    restore,
    login: (email, password, signal) => updateSession('post', '/users/login', { email, password }, signal),
    signup: (data, signal) => updateSession('post', '/users/signup', data, signal),
    updateProfile: (data, signal) => updateSession('patch', '/users/updateMe', data, signal),
    changePassword: (data, signal) => updateSession('patch', '/users/updateMyPassword', data, signal),
    resetPassword: (token, data, signal) => updateSession('patch', '/users/resetPassword/' + encodeURIComponent(token), data, signal),
    async logout() {
      await client.post('/users/logout');
      revision++;
      publish({ user: null, loading: false, unavailable: false });
    },
  };
}

export const session = createSession(api);
