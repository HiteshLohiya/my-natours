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
    config.sessionRevision = revision;
    return config;
  });
  client.interceptors.response.use(undefined, error => {
    if (error.response?.status === 401 && error.config?.sessionRevision === revision &&
        !['/users/login', '/users/signup', '/users/updateMyPassword'].includes(error.config.url)) {
      revision++;
      publish({ user: null, unavailable: false, loading: false });
    }
    return Promise.reject(error);
  });
  async function authenticate(path, data) {
    const res = await client.post(path, data);
    revision++;
    publish({ user: res.data.data.user, loading: false, unavailable: false });
    return state.user;
  }
  return {
    snapshot: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async restore() {
      const current = ++revision;
      publish({ loading: true });
      try {
        const res = await client.get('/users/me');
        if (revision === current) publish({ user: res.data.data.data, unavailable: false });
      } catch (error) {
        if (revision === current) publish({ unavailable: error.response?.status !== 401 });
      } finally {
        if (revision === current) publish({ loading: false });
      }
    },
    login: (email, password) => authenticate('/users/login', { email, password }),
    signup: data => authenticate('/users/signup', data),
    async logout() {
      await client.post('/users/logout');
      revision++;
      publish({ user: null, loading: false, unavailable: false });
    },
  };
}

export const session = createSession(api);
