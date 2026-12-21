'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, ImageIcon, ScanText, Upload, X } from 'lucide-react';
import { T } from '@/components/Stock/voice/parts';
import type { ClaimPhoto } from '../claims';

export type Slot = { key: string; label: string; of: string };
export type LabelRead = { useBy?: string; batch?: string };

type Props = {
  heading: string;
  slots: Slot[];
  /** What the label photo says. Asked for only when the claim needs the use-by or batch. */
  readLabel?: () => LabelRead;
  needs: { useBy?: boolean; batch?: boolean };
  onDone: (photos: Record<string, ClaimPhoto>, read: LabelRead) => void;
  onCancel: () => void;
};

const stamp = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const fmt = (iso?: string) => (iso ? new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '');

/** One photo after another, each named for what BFL needs to see, then what Edify read off the label. */
export default function CameraFlow({ heading, slots, readLabel, needs, onDone, onCancel }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const shutter = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camera, setCamera] = useState<'starting' | 'on' | 'none' | 'blocked'>(() => (typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'starting' : 'none'));
  const [i, setI] = useState(0);
  const [photos, setPhotos] = useState<Record<string, ClaimPhoto>>({});
  const [read, setRead] = useState<LabelRead | null>(null);
  const [label, setLabel] = useState<LabelRead>({});
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let live: MediaStream | null = null;
    let gone = false;
    if (typeof navigator.mediaDevices?.getUserMedia !== 'function') return;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (gone) { s.getTracks().forEach((t) => t.stop()); return; }
        live = s;
        setStream(s);
        setCamera('on');
      })
      .catch((e: { name?: string }) => setCamera(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'blocked' : 'none'));
    return () => { gone = true; live?.getTracks().forEach((t) => t.stop()); };
  }, []);

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream, read]);

  useEffect(() => { shutter.current?.focus(); }, [i, camera]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onCancel]);

  const slot = slots[i];
  const wantsRead = (needs.useBy || needs.batch) && !!readLabel;

  const keep = (photo: ClaimPhoto) => {
    const next = { ...photos, [slot.key]: photo };
    setPhotos(next);
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    if (slot.key === 'label' && wantsRead) { setRead(readLabel!()); return; }
    if (i + 1 < slots.length) setI(i + 1);
    else onDone(next, label);
  };

  const snap = () => {
    const v = video.current;
    if (camera !== 'on' || !v || !v.videoWidth) { keep({ src: 'demo', name: `IMG_${4000 + (Date.now() % 999)}.jpg`, takenAt: stamp() }); return; }
    const w = 720;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = Math.round((v.videoHeight / v.videoWidth) * w);
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
    keep({ src: c.toDataURL('image/jpeg', 0.7), name: `IMG_${4000 + (Date.now() % 999)}.jpg`, takenAt: stamp() });
  };

  /** A photo from the library, shrunk like a camera shot so the draft stays small. */
  const upload = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = Math.min(720, img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = Math.round((img.naturalHeight / img.naturalWidth) * w);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      keep({ src: c.toDataURL('image/jpeg', 0.7), name: file.name, takenAt: stamp() });
    };
    img.src = url;
  };

  const confirmRead = () => {
    const r = read ?? {};
    setLabel(r);
    setRead(null);
    if (i + 1 < slots.length) setI(i + 1);
    else onDone(photos, r);
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="cam-prompt" style={SHELL}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 20px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: T.lighter }}>{heading}</div>
          <div style={{ fontSize: 13, color: T.lighter }}>{read ? 'Check what Edify read' : `Photo ${i + 1} of ${slots.length}`}</div>
        </div>
        <button type="button" onClick={onCancel} aria-label="Close the camera" style={ICON_BTN}><X size={22} aria-hidden /></button>
      </div>

      <h2 id="cam-prompt" style={{ margin: '0 20px 14px', fontSize: 30, fontWeight: 700, color: T.white, letterSpacing: '-0.01em' }}>
        {read ? 'Edify read the label' : `Show me ${slot.of}`}
      </h2>

      <div style={{ position: 'relative', flex: 1, minHeight: 0, margin: '0 20px', borderRadius: 12, overflow: 'hidden', background: '#051541' }}>
        {camera === 'on' && <video ref={video} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: read ? 0.25 : 1 }} />}
        {camera !== 'on' && !read && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24, color: T.lighter }}>
            <div>
              <ImageIcon size={40} aria-hidden />
              <p style={{ margin: '10px 0 0', fontSize: 16, maxWidth: 360 }}>
                {camera === 'starting' ? 'Starting the camera…' : camera === 'blocked' ? "Edify can't use the camera. Allow it in your browser's settings, or upload a photo instead." : "There's no camera here. Press the button to use a demo photo, or upload one."}
              </p>
            </div>
          </div>
        )}
        {!read && <Frame />}
        {flash && <div aria-hidden style={{ position: 'absolute', inset: 0, background: T.white, opacity: 0.7 }} />}
        {read && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 20 }}>
            <div style={{ width: 'min(440px, 100%)', background: T.white, borderRadius: 12, padding: 22, color: T.navy }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600 }}><ScanText size={18} aria-hidden /> Check these match the label</div>
              {needs.useBy && (
                <label style={FIELD}>
                  <span style={FIELD_LABEL}>Use-by</span>
                  <input type="date" value={read.useBy ?? ''} onChange={(e) => setRead({ ...read, useBy: e.target.value })} style={INPUT} aria-describedby="useby-read" />
                  <span id="useby-read" style={{ fontSize: 13, color: T.caption }}>{fmt(read.useBy)}</span>
                </label>
              )}
              {needs.batch && (
                <label style={FIELD}>
                  <span style={FIELD_LABEL}>Batch code</span>
                  <input value={read.batch ?? ''} onChange={(e) => setRead({ ...read, batch: e.target.value })} style={INPUT} />
                </label>
              )}
              <button type="button" onClick={confirmRead} style={{ ...PRIMARY, width: '100%', marginTop: 16 }}><Check size={18} aria-hidden /> That&apos;s right</button>
            </div>
          </div>
        )}
      </div>

      {!read && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 12, padding: '18px 20px 24px' }}>
          <div>
            {camera === 'on' ? (
              <button type="button" onClick={() => keep({ src: 'demo', name: `IMG_${4000 + (Date.now() % 999)}.jpg`, takenAt: stamp() })} style={TEXT_BTN}>Use a demo photo</button>
            ) : camera !== 'starting' && (
              <>
                <button type="button" onClick={() => picker.current?.click()} style={{ ...TEXT_BTN, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Upload size={18} aria-hidden /> Upload a photo</button>
                <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
              </>
            )}
          </div>
          <button ref={shutter} type="button" onClick={snap} aria-label={`Take the photo of ${slot.of}`} style={SHUTTER}>
            <span aria-hidden style={{ display: 'block', width: 62, height: 62, borderRadius: '50%', background: T.white }} />
          </button>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }} aria-hidden>
            {slots.map((s, n) => (
              <span key={s.key} style={{ width: 10, height: 10, borderRadius: '50%', background: photos[s.key] ? T.yellow : n === i ? T.white : 'rgba(255,255,255,0.3)' }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Frame() {
  const corner = (pos: CSSProperties): CSSProperties => ({ position: 'absolute', width: 44, height: 44, borderColor: T.white, borderStyle: 'solid', borderWidth: 0, ...pos });
  return (
    <div aria-hidden style={{ position: 'absolute', inset: '12%' }}>
      <span style={corner({ top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 })} />
      <span style={corner({ top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 })} />
      <span style={corner({ bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 })} />
      <span style={corner({ bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 })} />
    </div>
  );
}

const SHELL: CSSProperties = { position: 'fixed', inset: 0, zIndex: 5020, display: 'flex', flexDirection: 'column', background: T.navy, fontFamily: 'var(--font-primary)' };
const ICON_BTN: CSSProperties = { display: 'grid', placeItems: 'center', width: 48, height: 48, borderRadius: 8, borderWidth: 0, background: 'rgba(255,255,255,0.14)', color: T.white, cursor: 'pointer' };
const SHUTTER: CSSProperties = { display: 'grid', placeItems: 'center', width: 80, height: 80, borderRadius: '50%', borderWidth: 4, borderStyle: 'solid', borderColor: T.white, background: 'transparent', cursor: 'pointer', padding: 0 };
const TEXT_BTN: CSSProperties = { minHeight: 44, padding: '0 6px', borderWidth: 0, background: 'transparent', color: T.white, fontSize: 15, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' };
const PRIMARY: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '0 18px', borderRadius: 8, borderWidth: 0, background: T.navy, color: T.white, fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' };
const FIELD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 };
const FIELD_LABEL: CSSProperties = { fontSize: 13, fontWeight: 700, color: T.caption };
const INPUT: CSSProperties = { minHeight: 48, padding: '0 14px', borderRadius: 8, borderWidth: 1, borderStyle: 'solid', borderColor: T.caption, fontSize: 17, fontFamily: 'inherit', color: T.navy };
