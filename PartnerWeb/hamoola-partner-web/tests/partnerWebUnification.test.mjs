import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { transformWithOxc } from 'vite'

const partnerRoot = path.resolve(import.meta.dirname, '..')
const webSharedRoot = path.resolve(partnerRoot, '..', '..', 'WebShared')
const outDir = path.join(partnerRoot, 'node_modules', '.tmp', 'partnerweb-test')

async function compileTs(srcPath, relOut, rewriteImports = (c) => c) {
  const raw = fs.readFileSync(srcPath, 'utf8')
  const { code } = await transformWithOxc(raw, srcPath)
  const dstPath = path.join(outDir, relOut)
  fs.mkdirSync(path.dirname(dstPath), { recursive: true })
  fs.writeFileSync(dstPath, rewriteImports(code), 'utf8')
  return dstPath
}

// Compile shared + PartnerWeb pure logic modules with Vite OXC so tests execute REAL code
const tokensDst = await compileTs(path.join(webSharedRoot, 'tokens/index.ts'), 'tokens.mjs')
const routingDst = await compileTs(path.join(webSharedRoot, 'core/src/routing/portalRouting.ts'), 'portalRouting.mjs')
const mockStoreDst = await compileTs(
  path.join(webSharedRoot, 'core/src/api/mockSessionStore.ts'),
  'mockSessionStore.mjs',
  (c) => c.replace(/from\s+['"]\.\.\/routing\/portalRouting['"]/, `from '${pathToFileURL(routingDst).href}'`)
)
const apiClientDst = await compileTs(path.join(webSharedRoot, 'core/src/api/createApiClient.ts'), 'createApiClient.mjs')
await compileTs(path.join(webSharedRoot, 'core/src/validation/errorLocalizer.ts'), 'errorLocalizer.mjs')
const authServiceDst = await compileTs(
  path.join(webSharedRoot, 'core/src/api/createUnifiedAuthService.ts'),
  'createUnifiedAuthService.mjs',
  (c) =>
    c
      .replace(/from\s+['"]\.\/errorLocalizer['"]/, `from '${pathToFileURL(path.join(outDir, 'errorLocalizer.mjs')).href}'`)
      .replace(/from\s+['"]\.\/mockSessionStore['"]/, `from '${pathToFileURL(mockStoreDst).href}'`)
)

const entityThemeDst = await compileTs(
  path.join(partnerRoot, 'src/shared/utils/entityTheme.ts'),
  'entityTheme.mjs',
  (c) => c.replace(/from\s+['"]@hamoola\/tokens['"]/, `from '${pathToFileURL(tokensDst).href}'`)
)
const navDst = await compileTs(path.join(partnerRoot, 'src/shared/utils/partnerNavigation.ts'), 'partnerNavigation.mjs')

const [portalRouting, apiClientMod, authServiceMod, entityTheme, partnerNav] = await Promise.all([
  import(pathToFileURL(routingDst).href),
  import(pathToFileURL(apiClientDst).href),
  import(pathToFileURL(authServiceDst).href),
  import(pathToFileURL(entityThemeDst).href),
  import(pathToFileURL(navDst).href),
])

function createMemStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => {
      throw new Error('localStorage.clear() is forbidden!')
    },
  }
}

test('PartnerWeb resolves Company vs Office PartnerType dynamically and disables switcher when authenticated', () => {
  assert.equal(entityTheme.resolveEntityKind('TransportPartner', 'Company'), 'TransportCompany')
  assert.equal(entityTheme.resolveEntityKind('TransportPartner', 'Office'), 'TransportOffice')
  assert.equal(entityTheme.resolveEntityKind('TransportCompany', null), 'TransportCompany')
  assert.equal(entityTheme.resolveEntityKind('TransportOffice', null), 'TransportOffice')

  assert.equal(
    entityTheme.resolveEffectiveEntityKind({
      previewMode: true,
      isAuthenticated: true,
      userAccountType: 'TransportPartner',
      userPartnerType: 'Office',
      previewEntityKind: 'TransportCompany',
    }),
    'TransportOffice'
  )

  assert.equal(
    entityTheme.canUseEntityPreviewSwitcher({
      previewMode: true,
      isAuthenticated: true,
      hasUserAccount: true,
    }),
    false
  )

  assert.equal(
    entityTheme.canUseEntityPreviewSwitcher({
      previewMode: true,
      isAuthenticated: false,
      hasUserAccount: false,
    }),
    true
  )
})

test('PartnerWeb maintains session continuity with MainWeb under hamoola_web prefix and clears only tokens on logout', async () => {
  const prevStorage = globalThis.localStorage
  const prevWindow = globalThis.window
  const prevFetch = globalThis.fetch
  const mem = createMemStorage()
  globalThis.localStorage = mem
  globalThis.window = { dispatchEvent: () => {} }

  mem.setItem(`${portalRouting.SHARED_WEB_STORAGE_PREFIX}_access_token`, 'shared-jwt')
  mem.setItem(`${portalRouting.SHARED_WEB_STORAGE_PREFIX}_refresh_token`, 'shared-ref')
  mem.setItem(`${portalRouting.SHARED_WEB_STORAGE_PREFIX}_device_id`, 'dev-keep-me')

  globalThis.fetch = async (url) => {
    const u = String(url)
    const okJson = (d) => new Response(JSON.stringify(d), { status: 200, headers: { 'Content-Type': 'application/json' } })
    if (u.endsWith('/api/identity/auth/me')) {
      return okJson({ succeeded: true, data: { userId: 'p1', isEnabled: true, phoneNumberConfirmed: true, accountStatus: 'Active', isRestrictedAccess: false } })
    }
    if (u.endsWith('/api/user-management/profiles/me')) {
      return okJson({
        succeeded: true,
        data: { userId: 'p1', phoneNumber: '+967771000222', fullName: 'شركة النجم', accountType: 'TransportPartner', partnerType: 'Company', roles: ['TransportPartner'], isIdentityApproved: true },
      })
    }
    if (u.endsWith('/api/user-management/verifications/me')) {
      return okJson({ succeeded: true, data: { status: 'Approved', submissionNumber: 1, canEdit: false } })
    }
    if (u.endsWith('/api/identity/auth/logout')) {
      return okJson({ succeeded: true })
    }
    return okJson({}, 404)
  }

  try {
    const { apiClient, tokenStorage } = apiClientMod.createWebApiClient({
      storagePrefix: portalRouting.SHARED_WEB_STORAGE_PREFIX,
      defaultDeviceName: 'Partner Browser',
      httpDeviceName: 'Hamoola Partner Web',
      clientChannel: 'WebPortal',
    })
    const auth = authServiceMod.createUnifiedAuthService({ apiClient, tokenStorage, mode: 'live' })

    const restoredUser = await auth.fetchCurrentUser()
    assert.equal(restoredUser.accountType, 'TransportPartner')
    assert.equal(restoredUser.partnerType, 'Company')

    await auth.logout()
    assert.equal(tokenStorage.getAccessToken(), null)
    assert.equal(tokenStorage.getRefreshToken(), null)
    assert.equal(mem.getItem(`${portalRouting.SHARED_WEB_STORAGE_PREFIX}_device_id`), 'dev-keep-me')
  } finally {
    globalThis.localStorage = prevStorage
    globalThis.window = prevWindow
    globalThis.fetch = prevFetch
  }
})

test('PartnerWeb redirects unauthenticated users cleanly to MainWeb /auth/login/partner without URL tokens', () => {
  const behindProxyUrl = partnerNav.resolveMainAuthEntryUrl('/auth/login/partner', {
    pathname: '/partner/loads/market',
  })
  assert.equal(behindProxyUrl, '/auth/login/partner')
  assert.equal(behindProxyUrl.includes('token='), false)

  const standaloneUrl = partnerNav.resolveMainAuthEntryUrl('/auth/login/partner', {
    pathname: '/loads/market',
  })
  assert.equal(standaloneUrl, 'http://localhost:3004/auth/login/partner')
})

test('PartnerWeb AppRouter enforces PartnerTypeGuard, preserves all operational pages, and avoids localStorage.clear', () => {
  const routerSrc = fs.readFileSync(path.join(partnerRoot, 'src/core/routing/AppRouter.tsx'), 'utf8')
  const requiredRoutes = [
    '/loads/market',
    '/loads/private',
    '/loads/mine',
    '/loads/trips',
    '/drivers/network',
    '/drivers/internal',
    '/vehicles',
    '/map',
    '/wallet',
    '/transactions',
    '/notifications',
    '/settings',
    '/company/licensing',
    '/office/licensing',
    '/onboarding/complete-profile',
    '/onboarding/review-submit',
    '/verification/suspended',
  ]
  for (const r of requiredRoutes) {
    assert.ok(routerSrc.includes(`"${r}"`), `Missing route ${r} in AppRouter.tsx`)
  }
  assert.ok(routerSrc.includes("PartnerTypeGuard allowedPartnerTypes={['Company']}"))
  assert.ok(routerSrc.includes("PartnerTypeGuard allowedPartnerTypes={['Office']}"))
  assert.equal(routerSrc.includes('localStorage.clear'), false)
  assert.equal(routerSrc.includes('<LoginPage'), false)
  assert.equal(routerSrc.includes('<RegisterPage'), false)
  assert.equal(routerSrc.includes('<ForgotPasswordPage'), false)
})
