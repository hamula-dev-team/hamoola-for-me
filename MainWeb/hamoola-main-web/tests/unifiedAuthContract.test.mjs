import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { transformWithOxc } from 'vite'

const mainWebRoot = path.resolve(import.meta.dirname, '..')
const webSharedCore = path.resolve(mainWebRoot, '..', '..', 'WebShared', 'core', 'src')
const outDir = path.join(mainWebRoot, 'node_modules', '.tmp', 'webshared-core-test')

async function buildRealWebSharedCore() {
  const relFiles = [
    'types/common.ts',
    'validation/errorLocalizer.ts',
    'validation/validators.ts',
    'routing/portalRouting.ts',
    'api/mockSessionStore.ts',
    'api/createApiClient.ts',
    'api/createUnifiedAuthService.ts',
  ]

  for (const rel of relFiles) {
    const srcPath = path.join(webSharedCore, rel)
    const dstPath = path.join(outDir, rel.replace(/\.ts$/, '.mjs'))
    fs.mkdirSync(path.dirname(dstPath), { recursive: true })
    const raw = fs.readFileSync(srcPath, 'utf8')
    const { code } = await transformWithOxc(raw, srcPath)
    // Rewrite relative TS imports without extension to .mjs for direct Node ESM execution
    const fixedImports = code.replace(
      /(from\s+['"])(\.[^'"]+?)(['"])/g,
      (_, p1, p2, p3) => `${p1}${p2.endsWith('.mjs') ? p2 : `${p2}.mjs`}${p3}`
    )
    fs.writeFileSync(dstPath, fixedImports, 'utf8')
  }

  const [routing, client, auth] = await Promise.all([
    import(pathToFileURL(path.join(outDir, 'routing/portalRouting.mjs')).href),
    import(pathToFileURL(path.join(outDir, 'api/createApiClient.mjs')).href),
    import(pathToFileURL(path.join(outDir, 'api/createUnifiedAuthService.mjs')).href),
  ])
  return { ...routing, ...client, ...auth }
}

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v))
    },
    removeItem: (k) => {
      store.delete(k)
    },
    clear: () => {
      throw new Error('localStorage.clear() must NEVER be called!')
    },
  }
}

const realCore = await buildRealWebSharedCore()

test('createApiClient + createUnifiedAuthService send WebPortal channel, preserve device_id, and fetch unified TransportPartner/BusinessShipper state', async () => {
  const originalLocalStorage = globalThis.localStorage
  const originalWindow = globalThis.window
  const originalFetch = globalThis.fetch
  const memStorage = createMemoryStorage()
  globalThis.localStorage = memStorage
  globalThis.window = { dispatchEvent: () => {} }

  const calls = []
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body })
    const jsonResp = (payload, status = 200) =>
      new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })

    if (String(url).endsWith('/api/identity/auth/login')) {
      return jsonResp({ accessToken: 'acc-1', refreshToken: 'ref-1' })
    }
    if (String(url).endsWith('/api/identity/auth/me')) {
      return jsonResp({
        succeeded: true,
        data: { userId: 'u-1', isEnabled: true, phoneNumberConfirmed: true, accountStatus: 'Active', isRestrictedAccess: false },
      })
    }
    if (String(url).endsWith('/api/user-management/profiles/me')) {
      return jsonResp({
        succeeded: true,
        data: {
          userId: 'u-1',
          phoneNumber: '+967771204881',
          fullName: 'شركة النخبة',
          accountType: 'TransportPartner',
          profileType: 'TransportPartner',
          partnerType: 'Office',
          roles: ['TransportPartner'],
          isIdentityApproved: true,
        },
      })
    }
    if (String(url).endsWith('/api/user-management/verifications/me')) {
      return jsonResp({
        succeeded: true,
        data: { verificationId: 'v-1', status: 'Approved', submissionNumber: 1, canEdit: false, submittedAtUtc: null, reviewedAtUtc: null, publicNotes: null },
      })
    }
    if (String(url).endsWith('/api/user-management/transport-partners/me/partner-type')) {
      return jsonResp({ succeeded: true, data: { partnerType: 'Office' } })
    }
    if (String(url).endsWith('/api/user-management/business-shippers/me/draft/commercial')) {
      return jsonResp({ succeeded: true, data: { shipperKind: 'Establishment' } })
    }
    if (String(url).endsWith('/api/identity/auth/logout')) {
      return jsonResp({ succeeded: true })
    }
    return jsonResp({}, 404)
  }

  try {
    const { apiClient, tokenStorage, deviceStorage } = realCore.createWebApiClient({
      storagePrefix: realCore.SHARED_WEB_STORAGE_PREFIX,
      defaultDeviceName: 'Test Browser',
      httpDeviceName: 'Test Web Portal',
      clientChannel: 'WebPortal',
    })
    const auth = realCore.createUnifiedAuthService({ apiClient, tokenStorage, mode: 'live' })

    await auth.login('+967771204881', 'Secret@123')
    const currentUser = await auth.fetchCurrentUser()

    assert.equal(currentUser.accountType, 'TransportPartner')
    assert.equal(currentUser.partnerType, 'Office')
    assert.equal(memStorage.getItem('hamoola_web_access_token'), 'acc-1')
    assert.equal(memStorage.getItem('hamoola_web_refresh_token'), 'ref-1')

    const dest = realCore.resolveAuthoritativePortalTarget(currentUser)
    assert.equal(dest.kind, 'partner')
    assert.equal(dest.partnerType, 'Office')
    assert.equal(dest.targetPath, '/partner/')

    await auth.setTransportPartnerType('Office')
    const ptCall = calls.find((c) => c.url.endsWith('/partner-type'))
    assert.equal(ptCall.method, 'PUT')
    assert.deepEqual(JSON.parse(ptCall.body), { partnerType: 'Office' })

    await auth.initializeBusinessShipperKind('Establishment', 'مؤسسة الفجر', 'CR-999')
    const bsCall = calls.find((c) => c.url.endsWith('/draft/commercial'))
    assert.equal(bsCall.method, 'PUT')
    assert.deepEqual(JSON.parse(bsCall.body), {
      shipperKind: 'Establishment',
      establishmentName: 'مؤسسة الفجر',
      commercialRegisterNumber: 'CR-999',
    })

    const savedDeviceId = deviceStorage.getDeviceId()
    await auth.logout()
    assert.equal(tokenStorage.getAccessToken(), null)
    assert.equal(memStorage.getItem('hamoola_web_device_id'), savedDeviceId)

    const loginCall = calls.find((c) => c.url.endsWith('/api/identity/auth/login'))
    assert.equal(new Headers(loginCall.headers).get('X-Hamoola-Client-Channel'), 'WebPortal')
  } finally {
    globalThis.localStorage = originalLocalStorage
    globalThis.window = originalWindow
    globalThis.fetch = originalFetch
  }
})
