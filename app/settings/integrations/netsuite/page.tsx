import { redirect } from 'next/navigation';

export default function NetSuiteRootPage() {
  redirect('/settings/integrations/netsuite/setup');
}
