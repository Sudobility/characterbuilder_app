/**
 * `/:lang/checkout`, where the Windows app sends a buyer, and the credit
 * wiring on the web.
 *
 * This app has no test runner of its own; run it with the library's:
 *   ../characterbuilder_ui/node_modules/.bin/vitest run --dir tests --globals --environment node
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  isPaymentsConfigured,
  paymentPlatform,
  resetPaymentsForTests,
  usesNativeIap,
} from '@sudobility/payments';
import {
  configureCreditPayments,
  createCreditAdapter,
  creditCheckoutProps,
  hasCreditUser,
  parseCheckoutUrl,
  resolveCheckoutTarget,
} from '@sudobility/consumables_pages';
import { CREDIT_STORE_PATH } from '../src/pages/CheckoutPage';

const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');

describe('/:lang/checkout', () => {
  const target = (url: string) =>
    resolveCheckoutTarget(parseCheckoutUrl(url), { creditsPath: CREDIT_STORE_PATH });

  it('goes on to the credit store with the request kept', () => {
    const to = target('/zh-hant/checkout?kind=credits&workspace=w1&package=pack_100&offering=credits');
    expect(to?.path).toBe(
      '/zh-hant/dashboard/credits?kind=credits&workspace=w1&package=pack_100&offering=credits'
    );
    const request = parseCheckoutUrl(to!.path);
    expect(request).toMatchObject({ kind: 'credits', workspaceId: 'w1', packageId: 'pack_100' });
    expect(creditCheckoutProps(request)).toEqual({
      initialPackageId: 'pack_100',
      initialOfferingId: 'credits',
    });
  });

  it('has no store for a subscription, and none for a URL that is no request', () => {
    expect(target('/en/checkout?kind=subscription&package=pro')).toBeNull();
    expect(target('/en/checkout')).toBeNull();
    expect(target('/en/checkout?kind=credits&package=a%20b')).toBeNull();
  });

  it('is registered, and the store applies the workspace through the entity switch and marks the package', () => {
    const app = read('src/App.tsx');
    expect(app).toContain('<Route path="checkout" element={<CheckoutPage />} />');
    // The store's real route, which the path above must match.
    expect(app).toContain('path="dashboard/:section"');
    const page = read('src/pages/CheckoutPage.tsx');
    expect(page).toContain('creditsPath={CREDIT_STORE_PATH}');
    expect(page).toContain('navigate(path, { replace: true })');
    const store = read('src/features/credits/CreditStore.tsx');
    expect(store).toContain('useCheckoutRequest(useLocation())');
    expect(store).toContain('selectEntityById(workspaceId)');
    expect(store).toContain('entities?.some((entity) => entity.id === workspaceId)');
    expect(store).toContain('{...creditCheckoutProps(checkout)}');
  });
});

describe('credit payments wiring (web)', () => {
  beforeEach(() => resetPaymentsForTests());

  it('is RevenueCat Web Billing, configured by the web key alone', () => {
    expect(paymentPlatform()).toBe('web');
    expect(usesNativeIap()).toBe(false);
    configureCreditPayments({ keys: { web: 'rcb_web', ios: 'appl_x', windows: 'rcb_win' } });
    expect(isPaymentsConfigured()).toBe(true);
    expect(hasCreditUser()).toBe(false);
    expect(typeof createCreditAdapter().purchase).toBe('function');
  });

  it('sells nothing without a key (a fresh clone)', () => {
    configureCreditPayments({ keys: { web: undefined } });
    expect(isPaymentsConfigured()).toBe(false);
    configureCreditPayments({ keys: { web: '', ios: 'appl_x' } });
    expect(isPaymentsConfigured()).toBe(false);
  });

  it('is what consumables.ts calls, with no store named', () => {
    const source = read('src/features/credits/consumables.ts');
    expect(source).toContain('configureCreditPayments({ keys: { web: REVENUECAT_WEB_KEY } })');
    expect(source).toMatch(/isPaymentsConfigured\(\)\s*\? createCreditAdapter\(\)\s*: unconfiguredPurchasing\(\)/);
    expect(source).not.toMatch(/Consumables(Web|RN)Adapter/);
  });
});
