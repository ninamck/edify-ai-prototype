import { Merriweather, Poppins } from 'next/font/google';
import DayPlanMocks from '@/components/Pret/dayplan/mocks/DayPlanMocks';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-mock-sans' });
const merriweather = Merriweather({ subsets: ['latin'], weight: ['400'], style: ['italic'], variable: '--font-mock-serif' });

/**
 * Mock-up only: two directions for Ask Edify on the shop's day plan, in the
 * brand toolkit's palette and type. Not linked from the app.
 */
export default function MockupDayPlanPage() {
  return (
    <div className={`${poppins.variable} ${merriweather.variable}`}>
      <DayPlanMocks />
    </div>
  );
}
