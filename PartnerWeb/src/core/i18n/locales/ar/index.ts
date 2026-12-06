import { common } from './common'
import { auth } from './auth'
import { onboarding } from './onboarding'
import { verification } from './verification'
import { dashboard } from './dashboard'
import { orders } from './orders'
import { shell } from './shell'
import { home } from './home'
import { drivers } from './drivers'
import { map } from './map'
import { trips } from './trips'
import { wallet } from './wallet'
import { notifications } from './notifications'
import { settings } from './settings'

export const arTranslations = {
  common,
  auth,
  onboarding,
  verification,
  dashboard,
  orders,
  shell,
  home,
  drivers,
  map,
  trips,
  wallet,
  notifications,
  settings,
} as const

export type TranslationSchema = typeof arTranslations
