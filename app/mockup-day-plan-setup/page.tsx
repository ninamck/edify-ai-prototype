import { Poppins } from 'next/font/google';
import SetupMock from '@/components/Pret/dayplan/setup/SetupMock';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-mock-sans' });

/** Mock-up only: how head office sets up the shop day plan. Not linked from the app. */
export default function MockupDayPlanSetupPage() {
  return (
    <div className={poppins.variable}>
      <SetupMock />
    </div>
  );
}
