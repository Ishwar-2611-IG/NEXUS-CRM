import { describe, expect, it } from 'vitest';
import { dealSchema, leadSchema, patchSchemas } from './crm.validation.js';

describe('CRM monetary input', () => {
  it.each([null, true, false, '', '100', 1.234, -1, Infinity])('rejects invalid amount %s', (amount) => {
    expect(dealSchema.safeParse({ title: 'Valid deal', amount }).success).toBe(false);
    expect(leadSchema.safeParse({ firstName: 'A', lastName: 'B', estimatedValue: amount }).success).toBe(false);
  });
  it.each([0, 120.55, 1e9])('accepts valid amount %s', (amount) => {
    expect(dealSchema.safeParse({ title: 'Valid deal', amount }).success).toBe(true);
  });
  it('rejects null or boolean probability and allows explicit zero', () => {
    expect(patchSchemas.deals.safeParse({ probability: null }).success).toBe(false);
    expect(patchSchemas.deals.safeParse({ probability: false }).success).toBe(false);
    expect(patchSchemas.deals.safeParse({ probability: 0 }).success).toBe(true);
  });
});