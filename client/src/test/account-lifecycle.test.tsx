import { describe,it,expect } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AccountLifecyclePage } from '../pages/AccountLifecyclePage';

describe('AccountLifecyclePage',()=>{it('renders email verification screen and blocks missing token',async()=>{const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host);await act(async()=>{root.render(<MemoryRouter initialEntries={['/verify-email']}><AccountLifecyclePage mode="verify"/></MemoryRouter>);});expect(host.textContent).toContain('Verify your email');const button=host.querySelector('button') as HTMLButtonElement;expect(button.disabled).toBe(true);await act(async()=>root.unmount());host.remove();});});
