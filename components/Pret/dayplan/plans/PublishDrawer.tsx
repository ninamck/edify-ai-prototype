'use client';

import DrawerShell from '@/components/ScheduledReports/DrawerShell';
import * as ui from '@/components/Pret/supportCentreUi';
import { TOMORROW, areaOf, dayLabel, gapsOf, problemsFor, type Change, type Setup, type Viewer } from './data';
import { flag, meta, sectionHead } from './ui';

export default function PublishDrawer({ open, onClose, draft, changes, viewer, onPublish }: { open: boolean; onClose: () => void; draft: Setup; changes: Change[]; viewer: Viewer; onPublish: () => void }) {
  const mySites = viewer === 'hq' ? null : areaOf(viewer).sites;
  const gaps = gapsOf(draft, problemsFor(draft, TOMORROW).filter(p => !mySites || mySites.includes(p.siteId)));
  const groups = Array.from(new Set(changes.map(c => c.when))).map(when => ({ when, items: changes.filter(c => c.when === when) }));

  return (
    <DrawerShell
      open={open}
      onClose={onClose}
      title={viewer === 'hq' ? 'Publish changes' : 'Publish for my shops'}
      width={480}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
          <button type="button" style={ui.primaryBtn} onClick={onPublish}>Publish</button>
        </div>
      }
    >
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {gaps.length > 0 && (
          <section aria-labelledby="pub-gaps" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h3 id="pub-gaps" style={sectionHead}>Gaps in tomorrow’s rota</h3>
            <ul className="row-list" style={ui.rowList}>
              {gaps.map(g => (
                <li key={g.key} style={{ padding: '9px 0', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={flag}>{g.text}</span>
                  <span style={meta}>{g.why}. These go to whoever is on.</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {groups.map(g => (
          <section key={g.when} aria-label={`From ${dayLabel(g.when)}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h3 style={sectionHead}>From {dayLabel(g.when)}</h3>
            <ul className="row-list" style={ui.rowList}>
              {g.items.map(c => <li key={c.id} style={{ padding: '9px 0', fontSize: 13.5, color: 'var(--color-text-primary)', lineHeight: 1.45 }}>{c.text}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </DrawerShell>
  );
}
