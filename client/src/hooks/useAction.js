import { useEffect, useRef, useState } from 'react';
import { requestMessage } from '../services/api';

// Ignore completions after navigation. Send the signal through to Axios as well.
export default function useAction() {
  const active = useRef(null);
  const [state, setState] = useState({});
  useEffect(() => () => active.current?.abort(), []);
  async function run(work, success, done) {
    if (active.current && !active.current.signal.aborted) return;
    const request = new AbortController();
    active.current = request;
    setState({ busy: true });
    try {
      const value = await work(request.signal);
      if (!request.signal.aborted) {
        setState({ success });
        done?.(value);
      }
    } catch (err) {
      if (!request.signal.aborted) {
        if (err.name === 'AbortError') setState({});
        else setState({ error: err.isAxiosError ? requestMessage(err, 'Request failed. Please try again.') : err.message });
      }
    } finally {
      if (active.current === request) active.current = null;
    }
  }
  return { ...state, run };
}
