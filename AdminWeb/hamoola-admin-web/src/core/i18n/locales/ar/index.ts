import { common } from './common';
import { verification } from './verification';
import { auth } from './auth';

export const arTranslations = {
  common,
  verification,
  auth,
} as const;

export type TranslationSchema = typeof arTranslations;
