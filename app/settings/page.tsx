import { redirect } from 'next/navigation';
import { PLAYBOOK_PATH, isPretPreview } from '@/lib/demoConfig';

/**
 * /settings is now a parent route hosting the Context / Sites / Users /
 * Company info tabs. The sidebar entry still points here, so we send
 * the operator straight to the Context tab (the newest surface and the
 * one most likely to be edited frequently). Pret's preview opens on the Playbook.
 */
export default function SettingsRootPage() {
  redirect(isPretPreview ? PLAYBOOK_PATH : '/settings/context');
}
