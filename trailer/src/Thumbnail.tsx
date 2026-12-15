import React from 'react';
import { AbsoluteFill, Img } from 'remotion';
import './fonts';
import { DISPLAY } from './fonts';
import { Cave, IceTile, Snow, Vignette, art } from './kit';

// YouTube / Devpost thumbnail, 1280×720
export const Thumbnail: React.FC = () => (
  <AbsoluteFill style={{ scale: '1' }}>
    <AbsoluteFill style={{ width: 1920, height: 1080, scale: String(1280 / 1920), transformOrigin: '0 0' }}>
      <Cave warm={0.55} dim={0.25} zoom={[1.1, 1.1]} />
      <Snow count={90} seed="thumb" />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 100%, rgba(255,110,40,.6), transparent 70%)' }} />
      <Img src={art('ledge.webp')} style={{ position: 'absolute', left: 100, top: 150, width: 1720 }} />
      <div style={{ position: 'absolute', left: 130, top: 205, display: 'flex', gap: 22 }}>
        {[...'MELTDOWN'].map((ch, i) => (
          <div key={i} style={{ rotate: `${[-3, 2, -2, 4, -4, 2, -3, 3][i]}deg`, translate: `0 ${i === 3 || i === 4 ? 30 : 0}px` }}>
            <IceTile ch={ch} size={184} kind={i === 3 || i === 4 ? 'warm' : 'base'} cap={!(i === 3 || i === 4)} heat={i === 3 || i === 4 ? 0.6 : 0} tip={0.9} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 120, top: 640, fontFamily: DISPLAY, fontSize: 150, lineHeight: 0.95, color: '#fff', textShadow: '0 10px 0 rgba(5,15,40,.85), 0 0 60px rgba(255,120,40,.6)' }}>
        THE WORD<br /><span style={{ color: '#ffb547' }}>MELTS.</span>
      </div>
      <Img src={art('mel-worried.webp')} style={{ position: 'absolute', right: 90, bottom: -10, height: 520, filter: 'drop-shadow(0 20px 40px rgba(0,0,0,.6))' }} />
      <Vignette strength={0.55} />
    </AbsoluteFill>
  </AbsoluteFill>
);
