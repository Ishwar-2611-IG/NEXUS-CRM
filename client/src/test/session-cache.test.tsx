import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

it('removes cached CRM records on sign-out and on account change', async () => {
  const cache = new QueryClient();
  const host = document.createElement('div');
  const root = createRoot(host);
  const session = { data: { data: { accessToken: 'example', user: { id: 'one', orgId: 'org' } } } };
  const post = vi.spyOn(api, 'post').mockResolvedValue(session);
  let auth!: ReturnType<typeof useAuth>;
  function Consumer() {
    auth = useAuth();
    return null;
  }
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={cache}>
          <AuthProvider>
            <Consumer />
          </AuthProvider>
        </QueryClientProvider>,
      ),
    );
    cache.setQueryData(['leads'], ['first workspace']);
    await act(() => auth.logout());
    expect(cache.getQueryData(['leads'])).toBeUndefined();
    expect(auth.user).toBeNull();
    cache.setQueryData(['dashboard'], 'stale workspace');
    await act(() => auth.login('two@example.test', 'example'));
    expect(cache.getQueryData(['dashboard'])).toBeUndefined();
  } finally {
    await act(async () => root.unmount());
    post.mockRestore();
  }
});
