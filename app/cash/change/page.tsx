'use client';

import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop } from '@/components/Pret/cash/CashUi';
import ChangeReceived from '@/components/Pret/cash/ChangeReceived';

/** Shops order change outside Edify. This records what arrives. */
export default function CashChangePage() {
  const { shop } = useCashShop();
  if (!shop) return <NoShop />;
  return <ChangeReceived />;
}
