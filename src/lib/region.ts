/**
 * The edition of the site being run. One codebase serves two: the UK board (the default) and,
 * with VITE_REGION=mu, the board for Mauritius. Everything that differs between them is here.
 */
export type RegionId = 'uk' | 'mu';

export const REGION: RegionId = import.meta.env.VITE_REGION === 'mu' ? 'mu' : 'uk';

export const isMu = REGION === 'mu';
