import { CalendarDays, Heart, Soup } from 'lucide-react';
import { C, LABEL, IconDisc } from '@/components/Pret/kitchenTv/tvTheme';
import type { NewsKind, StaffScreen } from './staffTvData';

const ICON: Record<NewsKind, { bg: string; icon: React.ReactNode }> = {
  launch: { bg: C.tilePace, icon: <Soup size={28} color={C.inkStrong} strokeWidth={2.4} /> },
  thanks: { bg: C.tileSales, icon: <Heart size={28} color={C.inkStrong} strokeWidth={2.4} /> },
  rota: { bg: C.cream, icon: <CalendarDays size={28} color={C.inkStrong} strokeWidth={2.4} /> },
};

/** The Support Centre's news for the team this week. */
export default function WeeklyPretTile({ news }: { news: StaffScreen['news'] }) {
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: '26px 32px', display: 'flex', flexDirection: 'column', gap: 16, color: C.white }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={LABEL}>Weekly Pret</span>
        <span style={{ fontSize: 22, fontWeight: 500, color: C.blueLighter }}>From {news.from}</span>
      </div>
      {news.items.map(item => (
        <div key={item.title} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
          <IconDisc bg={ICON[item.kind].bg} size={52}>
            {ICON[item.kind].icon}
          </IconDisc>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15 }}>{item.title}</span>
            <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.3, color: C.blueLighter }}>{item.body}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
