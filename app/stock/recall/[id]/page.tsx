'use client';

import { useParams } from 'next/navigation';
import RecallCheck from '@/components/Pret/recall/RecallCheck';

export default function RecallCheckPage() {
  const { id } = useParams<{ id: string }>();
  return <RecallCheck id={decodeURIComponent(id)} />;
}
