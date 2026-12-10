/**
 * Test-only credentials for the mock sign-in flow (no backend).
 * Never use real passwords here. Remove when a real auth API is connected.
 */
export const MOCK_ADMIN = {
  email: 'admin@astrovedas.in',
  password: 'Astro@2026',
  code: '730512',
} as const;
