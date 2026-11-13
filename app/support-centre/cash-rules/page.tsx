import { redirect } from 'next/navigation';

export default function CashRulesRedirect() {
  redirect('/support-centre/rules?area=cash');
}
