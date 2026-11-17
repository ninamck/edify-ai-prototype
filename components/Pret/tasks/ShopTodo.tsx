'use client';

import Link from 'next/link';
import * as ui from '@/components/Pret/supportCentreUi';

/** The Support Centre has no shop day of its own. A shop's day is its day plan. */
export function SupportCentreTodo() {
  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '40px 16px', fontFamily: 'var(--font-primary)' }}>
      <div style={ui.card}>
        <h1 style={ui.h1}>Day plans belong to shops</h1>
        <p style={ui.lede}>
          Pick a shop from the site switcher to see its day as the team sees it. To see how the tasks you sent are going, open Tasks in the Support Centre.
        </p>
        <div>
          <Link href="/support-centre/tasks" style={{ ...ui.primaryBtn, display: 'inline-block', textDecoration: 'none' }}>Open Tasks</Link>
        </div>
      </div>
    </div>
  );
}
