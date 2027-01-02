/**
 * The credit store, driven entirely by the shared `CreditStorePage` from
 * `@sudobility/consumables_pages`. Data, copy and callbacks come from
 * `useCreditStore`, shared with the paywall so the two cannot drift.
 *
 * A checkout link from the Windows app (`/:lang/checkout` → here, see
 * `pages/CheckoutPage.tsx`) names the package, which is marked, and may name
 * the workspace the credits are for, which becomes the current one if it is
 * one of this account's. The buyer still presses Buy.
 */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useCurrentEntityOptional } from '@sudobility/entity_client';
import {
  CreditStorePage,
  creditCheckoutProps,
  useCheckoutRequest,
} from '@sudobility/consumables_pages';
import { useCreditStore } from './useCreditStore';

export function CreditStore() {
  const checkout = useCheckoutRequest(useLocation());
  const workspaces = useCurrentEntityOptional();
  const workspaceId = checkout?.workspaceId;
  const entities = workspaces?.entities;
  const currentEntityId = workspaces?.currentEntityId ?? null;
  const selectEntityById = workspaces?.selectEntityById;
  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (!workspaceId || !selectEntityById || applied.current === workspaceId) {
      return;
    }
    // Not loaded yet, or not a workspace of this account: left as it is.
    if (!entities?.some((entity) => entity.id === workspaceId)) return;
    applied.current = workspaceId;
    // The app's own switch; the balance follows it (EntityBridge).
    if (workspaceId !== currentEntityId) selectEntityById(workspaceId);
  }, [workspaceId, entities, currentEntityId, selectEntityById]);

  return (
    <CreditStorePage {...useCreditStore()} {...creditCheckoutProps(checkout)} />
  );
}
