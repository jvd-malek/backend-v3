import { digits } from '../identity.js';
import { maxTerms } from './config.js';

// Keep aligned with ney_normalize in migration 0009.
export function normalize(value: string) {
  return digits(value.toLowerCase()).replace(/[يى]/g,'ی').replace(/ك/g,'ک')
    .replace(/[ـً-ٰٟ]/g,'').replace(/[^a-z0-9ء-غف-يپچژگکیآؤئۀ]+/g,' ').trim();
}

export function terms(value: string) {
  return [...new Set(normalize(value).split(' ').filter(Boolean))].slice(0, maxTerms);
}
