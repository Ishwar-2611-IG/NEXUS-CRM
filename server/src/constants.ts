export const ROLES=['ADMIN','MANAGER','SALES_REP'] as const;
export type Role=(typeof ROLES)[number];
export const ACCESS_TOKEN_TTL_SECONDS=15*60;
export const REFRESH_TOKEN_TTL_MS=7*24*60*60*1000;
export const REFRESH_COOKIE_NAME='nexus_refresh';
