import { useEffect, useState } from 'react';
import api, { requestMessage } from '../services/api';

export default function useResource(url) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    api.get(url, { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setResult({ url, attempt, data: response.data.data });
    }).catch(err => {
      if (!controller.signal.aborted) setResult({ url, attempt, error: requestMessage(err, 'Could not load this page.') });
    });
    return () => controller.abort();
  }, [url, attempt]);
  const current = result?.url === url ? result : null;
  return { data: current?.data, error: current?.attempt === attempt ? current?.error : null,
    loading: Boolean(url && current?.attempt !== attempt), retry: () => setAttempt(n => n + 1) };
}
