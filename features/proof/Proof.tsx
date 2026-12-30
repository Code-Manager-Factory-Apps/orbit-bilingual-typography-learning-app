import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Doc, Run } from '../../shared/model';
import { shape, type Shape } from '../../shared/fonts';
import { cylinderVisible, outlinePlacement, transformOutline } from './geometry';
import './proof.css';

type Props = { d: Doc; t?: number; guides?: string[]; highlight?: string };
type Shaped = { en: Shape | null; ar: Shape | null; warnings: string[] };
const empty: Shaped = { en: null, ar: null, warnings: [] };

function specimen(run: Run, script: 'en' | 'ar', data: Shape, doc: Doc, key: string, highlight?: string) {
  const place = outlinePlacement(data, run, doc, script);
  const glyphs = place.paths;
  const total = place.width;
  const height = run.size * run.leading;
  const vertical = doc.fx === 'vertical';
  const isSealLower = key === 'en' && doc.fx === 'seal';
  const lowerDoc: Doc = isSealLower ? { ...doc, p: { ...doc.p, radius: doc.p.bottomRadius || 110, topRadius: doc.p.bottomRadius || 110, start: 90, bend: -1 } } : doc;
  const visible = doc.fx === 'cylinder' ? glyphs.filter(g => cylinderVisible(g.x + g.advance / 2, total, doc)) : glyphs;
  const warningClipped = visible.length < glyphs.length;
  const cx = 240, cy = doc.layout === 'stack' && doc.mode === 'mix'
    ? (key === 'ar' ? 130 : 230)
    : 180 + (key === 'ar' && doc.fx === 'seal' ? -22 : key === 'en' && doc.fx === 'seal' ? 22 : 0);
  const scaleFactor = doc.fx === 'seal' ? 0.73 : 1;
  const transformDoc = scaleFactor !== 1 ? { ...lowerDoc, p: { ...lowerDoc.p, radius: lowerDoc.p.radius * scaleFactor, topRadius: lowerDoc.p.topRadius * scaleFactor } } : lowerDoc;
  const pathElements = visible.map((g, index) => {
    let path = transformOutline(g.path, { x: g.x * scaleFactor, y: (g.y + run.baseline) * scaleFactor }, transformDoc.fx, transformDoc, total * scaleFactor, { centerY: cy });
    if (doc.fx === 'diagonal' || doc.fx === 'vertical') {
      const angle = (doc.p.angle || 0) * Math.PI / 180 + (vertical ? Math.PI / 2 : 0);
      path = transformOutline(g.path, { x: g.x * scaleFactor, y: (g.y + run.baseline) * scaleFactor }, 'straight', transformDoc, total * scaleFactor, { centerY: cy });
      return <path key={`${g.id}-${index}`} d={path} />;
    }
    if (doc.fx === 'extrusion') {
      const a = (doc.p.depthAngle || 45) * Math.PI / 180, dx = Math.cos(a) * (doc.p.depth || 12), dy = Math.sin(a) * (doc.p.depth || 12);
      const face = transformOutline(g.path, { x: g.x, y: g.y + run.baseline }, 'straight', doc, total, { centerY: cy });
      return <g key={`${g.id}-${index}`}><path className="proof-depth" d={face} transform={`translate(${dx} ${dy})`} /><path d={face} /></g>;
    }
    if (doc.fx === 'overlap') {
      const face = transformOutline(g.path, { x: g.x, y: g.y + run.baseline }, 'straight', doc, total, { centerY: cy });
      return <g key={`${g.id}-${index}`}><path className="proof-ghost" d={face} transform={`translate(${doc.p.offsetX || 0} ${doc.p.offsetY || 0})`} /><path d={face} /></g>;
    }
    return <path key={`${g.id}-${index}`} d={path} />;
  });
  const marks = highlight ? glyphs.filter(g => g.cluster >= 0 && doc[script].text.slice(g.cluster).startsWith(highlight)).map(g => <circle key={`mark-${g.cluster}`} className="proof-highlight" cx={cx + g.x - total / 2 + g.advance / 2} cy={cy - run.size * 0.62} r="4" />) : null;
  return <g className={`proof-run proof-${script}`} lang={script === 'ar' ? 'ar' : 'en'} direction={script === 'ar' ? 'rtl' : 'ltr'} aria-label={run.text}>
    <g className="proof-outline" fill={doc.ink} fillRule="evenodd" opacity={doc.fx === 'overlap' ? doc.p.opacity || 0.65 : 1}>{pathElements}{marks}</g>
    <text className="proof-selectable" x="240" y={cy} textAnchor="middle" direction={script === 'ar' ? 'rtl' : 'ltr'}>{run.text}</text>
    {warningClipped && <title>Some glyphs are behind the cylinder silhouette.</title>}
    {doc.fx === 'seal' && key === 'ar' && <circle className="proof-lock-dot" cx="240" cy="180" r="3" />}
  </g>;
}

export function Proof({ d, t = 0, guides = [], highlight }: Props) {
  const [shaped, setShaped] = useState<Shaped>(empty);
  const [pending, setPending] = useState(true);
  const version = useRef(0);
  const resolved = useMemo(() => {
    if (d.fx !== 'motion' || !t) return d;
    const p: Doc['p'] = { ...d.p, angle: (d.p.angle || 0) * t, amplitude: (d.p.amplitude || 0) * t, phase: (d.p.phase || 0) * t };
    return { ...d, p };
  }, [d, t]);

  useEffect(() => {
    const id = ++version.current;
    let alive = true;
    setPending(true);
    Promise.all([shape(resolved.en, 'en'), shape(resolved.ar, 'ar')]).then(([en, ar]) => {
      if (!alive || id !== version.current) return;
      setShaped({ en, ar, warnings: [...en.warnings, ...ar.warnings] });
      setPending(false);
    }).catch(err => {
      if (!alive || id !== version.current) return;
      setShaped({ en: null, ar: null, warnings: [err instanceof Error ? err.message : String(err)] });
      setPending(false);
    });
    return () => { alive = false; };
  }, [resolved.en, resolved.ar]);

  const enOn = resolved.mode !== 'ar' && !!resolved.en.text;
  const arOn = resolved.mode !== 'en' && !!resolved.ar.text;
  const lineY = (resolved.layout === 'stack' && enOn && arOn) ? 140 : 180;
  const ready = !pending && !!shaped.en && !!shaped.ar;
  const warnings = [...shaped.warnings];
  if (resolved.fx === 'cylinder' && shaped.en && shaped.en.glyphs.some(g => !cylinderVisible(g.x + g.advance / 2, shaped.en!.width, resolved))) warnings.push('Cylinder clips glyphs behind its silhouette.');
  return <section className="proof" aria-label="Typography proof" data-fx={resolved.fx}>
    <svg id="proof-a" className="proof-svg" data-ready={ready ? 'true' : 'false'} viewBox="0 0 480 360" role="img" aria-label={`${resolved.en.text} ${resolved.ar.text}`}>
      <rect width="480" height="360" rx="8" fill={resolved.paper} />
      {guides.includes('grid') && <g className="proof-grid">{Array.from({ length: 19 }, (_, i) => <path key={`v${i}`} d={`M${i * 25.25} 0V360`} />)}{Array.from({ length: 15 }, (_, i) => <path key={`h${i}`} d={`M0 ${i * 25.7}H480`} />)}</g>}
      {guides.includes('circle') && <circle className="proof-ring" cx="240" cy="180" r="110" />}
      {guides.includes('baseline') && <path className="proof-guide" d={`M36 ${lineY}H444`} />}
      {guides.includes('bounds') && <rect className="proof-bounds" x="40" y="60" width="400" height="240" />}
      {guides.includes('joins') && <path className="proof-guide proof-joins" d="M150 180H330" />}
      {guides.includes('path') && <path className="proof-guide" d={`M100 180Q240 ${180 - (resolved.p.amplitude || 20)} 380 180`} />}
      {resolved.fx === 'cylinder' && <defs><clipPath id="proof-cylinder-window"><rect x={240 - Math.max(30, Math.abs(resolved.p.cylinderRadius || 110))} y="40" width={2 * Math.max(30, Math.abs(resolved.p.cylinderRadius || 110))} height="280" /></clipPath></defs>}
      <g clipPath={resolved.fx === 'cylinder' ? 'url(#proof-cylinder-window)' : undefined}>
        {ready && enOn && specimen(resolved.en, 'en', shaped.en!, resolved, 'en', highlight)}
        {ready && arOn && specimen(resolved.ar, 'ar', shaped.ar!, resolved, 'ar', highlight)}
      </g>
      {resolved.layout === 'stack' && enOn && arOn && <g transform="translate(0 56)">{/* spacing retained for independent script baselines */}</g>}
      {resolved.layout === 'side' && enOn && arOn && <g className="proof-side-label"><text x="88" y="330">{resolved.en.text}</text><text x="392" y="330" direction="rtl">{resolved.ar.text}</text></g>}
      {resolved.inline && <text className="proof-inline" x="240" y="328" textAnchor="middle"><tspan>{resolved.inline}</tspan></text>}
      {resolved.fx === 'seal' && <circle className="proof-ring" cx="240" cy="180" r="110" />}
      {resolved.fx === 'extrusion' && <path className="proof-light" d="M60 45l20-10" />}
      {resolved.fx === 'cylinder' && <path className="proof-silhouette" d="M240 65A115 115 0 0 1 240 295" />}
      {!ready && <text className="proof-status" x="240" y="180" textAnchor="middle">Shaping…</text>}
      {warnings.length > 0 && <g className="proof-warnings"><title>{warnings.join(' ')}</title><text x="16" y="344">{warnings.length} coverage / clipping warning{warnings.length === 1 ? '' : 's'}</text></g>}
      <text className="proof-accessible" x="0" y="0">{[resolved.en.text, resolved.ar.text].filter(Boolean).join(' · ')}</text>
    </svg>
    {warnings.length > 0 && <ul className="proof-warning-list" aria-live="polite">{warnings.map((w, i) => <li key={`${i}-${w}`}>{w}</li>)}</ul>}
  </section>;
}
