import { createAuthI18n } from '@hamoola/web-core'
import arAuth from '../locales/ar/auth.json'
import enAuth from '../locales/en/auth.json'

export const partnerAuthI18n = createAuthI18n({
  appResources: {
    ar: arAuth,
    en: enAuth,
  },
})
