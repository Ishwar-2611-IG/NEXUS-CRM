import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { ResourcePage } from '../pages/ResourcePage';
import { api } from '../lib/api';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'tester', orgId: 'test', role: 'ADMIN' } }) }));

const cases = [
  ['leads', 'lead', 'firstName', 'Asha'],
  ['contacts', 'contact', 'firstName', 'Ravi'],
  ['companies', 'company', 'name', 'Sample Company'],
  ['deals', 'deal', 'title', 'Sample Deal'],
  ['tasks', 'task', 'title', 'Sample Task'],
] as const;

for (const [resource, singular, field, value] of cases) {
  it(`opens, labels, prefills and closes Add/Edit ${singular} dialogs`, async () => {
    const show = vi.fn(function(this: HTMLDialogElement) { this.setAttribute('open', ''); });
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: show });
    const cache = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const result = { data: [{ id: 'one', [field]: value, createdAt: '2026-12-27T10:00:00Z' }], meta: { pages: 1, total: 1 } };
    cache.setQueryData([resource, 'test', 'tester', '', 1], result);
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: result });
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const click = async (button: HTMLButtonElement) => {
      await act(async () => button.click());
    };
    try {
      await act(async () => root.render(<QueryClientProvider client={cache}><ResourcePage resource={resource}/></QueryClientProvider>));
      await click(Array.from(host.querySelectorAll('button')).find(b => b.textContent?.trim() === `Add ${singular}`)!);
      let dialog = host.querySelector('dialog')!;
      expect(dialog.classList.contains('record-dialog')).toBe(true);
      expect(show).toHaveBeenCalledTimes(1);
      expect(dialog.querySelector('h3')?.textContent?.trim()).toBe(`Add ${singular}`);
      expect(dialog.querySelector(`label[for="record-${field}"]`)).not.toBeNull();
      expect((dialog.querySelector(`#record-${field}`) as HTMLInputElement).required).toBe(true);
      expect((dialog.querySelector(`#record-${field}`) as HTMLInputElement).value).toBe('');
      await click(dialog.querySelector('button[aria-label="Close"]')!);
      expect(host.querySelector('dialog')).toBeNull();
      await click(host.querySelector(`button[aria-label="Edit ${singular}"]`)!);
      dialog = host.querySelector('dialog')!;
      expect(show).toHaveBeenCalledTimes(2);
      expect(dialog.querySelector('h3')?.textContent?.trim()).toBe(`Edit ${singular}`);
      expect((dialog.querySelector(`#record-${field}`) as HTMLInputElement).value).toBe(value);
      expect(dialog.querySelector('button[type="submit"]')?.textContent).toContain('Save changes');
      await click(Array.from(dialog.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Cancel')!);
      expect(host.querySelector('dialog')).toBeNull();
    } finally {
      await act(async () => root.unmount());
      get.mockRestore();
      cache.clear();
    }
  });
}
