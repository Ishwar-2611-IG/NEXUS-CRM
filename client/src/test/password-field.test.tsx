import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { PasswordField } from '../components/PasswordField';

describe('PasswordField', () => {
  it('masks the password by default and toggles visibility without submitting', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let submits = 0;
    await act(async () => root.render(<form onSubmit={(e) => { e.preventDefault(); submits++; }}><PasswordField label="Password" defaultValue="fake-test-password" /></form>));
    const input = host.querySelector('input')!;
    const button = host.querySelector('button')!;
    expect(input.type).toBe('password');
    expect(button.getAttribute('aria-label')).toBe('Show password');
    expect(button.type).toBe('button');
    await act(async () => button.click());
    expect(input.type).toBe('text');
    expect(input.value).toBe('fake-test-password');
    expect(button.getAttribute('aria-label')).toBe('Hide password');
    await act(async () => button.click());
    expect(input.type).toBe('password');
    expect(submits).toBe(0);
    await act(async () => root.unmount());
    host.remove();
  });
});
