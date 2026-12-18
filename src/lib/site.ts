export const SITE_LABEL = process.env.NEXT_PUBLIC_SITE_LABEL || 'upiwrapped.app';
export const SITE_URL = 'https://upiwrapped.app';
export const CREATOR_HANDLE = '@JangidJohny';
export const CREATOR_URL = 'https://x.com/JangidJohny';

/** Where the numbers on the cards came from. */
export type Provenance = 'verified' | 'self-reported' | 'sample';

export const PROVENANCE_STAMP: Record<Provenance, string> = {
  verified: 'VERIFIED OFFLINE',
  'self-reported': 'SELF-REPORTED',
  sample: 'SAMPLE DATA',
};

export const PROVENANCE_PERSONA_LABEL: Record<Provenance, string> = {
  verified: 'VERIFIED PERSONA',
  'self-reported': 'SELF-REPORTED PERSONA',
  sample: 'SAMPLE PERSONA',
};
