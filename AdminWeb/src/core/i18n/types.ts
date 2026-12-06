import { arTranslations } from './locales/ar';

export type TranslationSchema = typeof arTranslations;

type Prev = [never, 0, 1, 2, 3, 4, 5, 6, 7, 8, ...never[]];

export type LeafPaths<T, D extends number = 6> = [D] extends [never]
  ? never
  : T extends object
  ? {
      [K in keyof T]-?: K extends string | number
        ? T[K] extends object
          ? `${K}.${LeafPaths<T[K], Prev[D]>}`
          : `${K}`
        : never;
    }[keyof T]
  : never;

export type TranslationKey = LeafPaths<TranslationSchema>;

export type SupportedLanguage = 'ar';
