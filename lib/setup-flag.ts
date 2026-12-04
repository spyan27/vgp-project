/**
 * Sign-up and setup are retired for now (CLAUDE.md §14): learners come in
 * through the two demo profiles. The screens, services and tests are kept;
 * SETUP_ENABLED=true brings the screens back (the e2e suite sets it).
 */
export const setupEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => env.SETUP_ENABLED === "true";
