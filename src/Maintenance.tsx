import React, { useEffect, useState } from 'react';

/* ------------------------------------------------------------------ *
 *  Shown to visitors instead of the site while an admin has maintenance
 *  mode on (admin panel → Site switches). The admin panel (/#admin) and
 *  the scanner (/#scan) keep working; admins still see the site itself.
 *  A signed-out admin signs in on the scanner page, then opens /#admin.
 *  It always fits one screen: nothing here scrolls. The picture: an
 *  astronaut hammers a loose panel of the site back into place while a
 *  wrench turns the two gears on its side, tooth in tooth.
 * ------------------------------------------------------------------ */
// `r` is where the teeth of two gears meet; gears whose r is in step with their number of teeth run together
const gear = (teeth: number, r: number) => {
  const p: string[] = [];
  for (let i = 0; i < teeth; i++) {
    for (const [f, d] of [[0, r - 4], [0.22, r + 3.4], [0.5, r + 3.4], [0.72, r - 4]] as const) {
      const a = ((i + f) / teeth) * Math.PI * 2;
      p.push(`${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`);
    }
  }
  return `M${p.join('L')}Z`;
};

export default function Maintenance() {
  const [was] = useState(() => document.title);   // the admin's preview puts it back
  useEffect(() => {
    document.title = "Under maintenance · COSMOS'27";
    document.getElementById('splash')?.remove();
    const root = document.documentElement;
    root.classList.add('mnt-on');
    return () => { root.classList.remove('mnt-on'); document.title = was; };
  }, [was]);
  return (
    <main className="mnt">
      <style>{`
        html.mnt-on, html.mnt-on body { overflow: hidden !important; }
        .mnt { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; padding: 2vh 20px; text-align: center; overflow: hidden; color: #e2e8f0;
          background: radial-gradient(ellipse 70% 55% at 50% 40%, #0f2348 0%, #071230 55%, #03050b 100%); }
        .mnt-grid { position: absolute; inset: 0; pointer-events: none; opacity: .5;
          background-image: linear-gradient(rgba(63,224,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(63,224,255,.06) 1px, transparent 1px);
          background-size: 48px 48px; -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 30%, transparent 80%); mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 30%, transparent 80%); }
        .mnt-in { position: relative; display: flex; flex-direction: column; align-items: center; gap: min(2.4vh, 22px); width: 100%; max-width: 1000px; }
        .mnt-logo { width: min(74vw, 46vh, 520px); height: auto; }
        .mnt-art { width: min(92vw, 62vh, 760px); height: auto; overflow: visible; }
        .mnt-tape { display: inline-flex; align-items: center; gap: .9rem; padding: .45rem 1.1rem; color: #04050b; font-family: 'Geist', sans-serif; font-stretch: 115%; white-space: nowrap;
          font-weight: 900; font-size: clamp(10px, 1.7vh, 12px); letter-spacing: .24em; text-transform: uppercase; border-radius: 18px;
          background: linear-gradient(180deg, rgba(255,255,255,.5) 0 1px, transparent 1px), linear-gradient(180deg, #eef2fa, #c2cce3 55%, #a6b2cf); }
        .mnt-tape i { width: 34px; height: 10px; background: repeating-linear-gradient(115deg, #04050b 0 3px, transparent 3px 7px); }
        .mnt-title { margin: 0; font-family: var(--cz-title); font-weight: 600; text-transform: uppercase; line-height: 1.05; font-size: min(6.4vw, 5.2vh, 60px); color: #fff; }
        .mnt-text { margin: 0; font-size: clamp(13px, 2.1vh, 18px); line-height: 1.5; color: #cbd5e1; }
        .mnt-when { margin: 0; font-size: clamp(10px, 1.6vh, 12px); letter-spacing: .12em; text-transform: uppercase; color: #a9b5cb; }

        .mnt-art * { transform-box: view-box; }
        .mnt-gear-a { transform-origin: 462px 100px; animation: mntTurn 3.2s cubic-bezier(.5,0,.3,1) infinite; }
        .mnt-gear-b { transform-origin: 493.2px 139.9px; animation: mntTurnB 3.2s cubic-bezier(.5,0,.3,1) infinite; }
        .mnt-wrench { transform-origin: 462px 100px; animation: mntWrench 3.2s cubic-bezier(.5,0,.3,1) infinite; }
        @keyframes mntTurn { 0%, 12% { transform: rotate(0); } 50%, 100% { transform: rotate(60deg); } }
        @keyframes mntTurnB { 0%, 12% { transform: rotate(0); } 50%, 100% { transform: rotate(-90deg); } }
        @keyframes mntWrench { 0%, 12% { transform: rotate(-30deg); } 50%, 58% { transform: rotate(30deg); } 92%, 100% { transform: rotate(-30deg); } }
        /* one hammer blow every 1.1 s: a slow lift, a fast drop, a small bounce; everything else answers at 50% */
        .mnt-arm { transform-origin: 121px 150px; animation: mntHit 1.1s infinite; }
        @keyframes mntHit { 0% { transform: rotate(-6deg); animation-timing-function: cubic-bezier(.3,0,.3,1); } 36% { transform: rotate(-44deg); animation-timing-function: cubic-bezier(.7,0,1,.6); }
          50% { transform: rotate(0); animation-timing-function: ease-out; } 62% { transform: rotate(-12deg); animation-timing-function: ease-in; } 74%, 100% { transform: rotate(-6deg); } }
        .mnt-body { transform-origin: 96px 236px; animation: mntLean 1.1s ease-in-out infinite; }
        @keyframes mntLean { 0%, 74%, 100% { transform: rotate(0); } 36% { transform: rotate(-3deg); } 50% { transform: rotate(2.5deg); } }
        .mnt-panel { transform-origin: 318px 137px; animation: mntPanel 6.6s infinite; }
        @keyframes mntPanel { 0%, 7% { transform: rotate(9deg); } 9%, 24% { transform: rotate(6deg); } 26%, 40% { transform: rotate(3.6deg); } 42%, 57% { transform: rotate(1.6deg); } 59%, 90% { transform: rotate(0); } 96%, 100% { transform: rotate(9deg); } }
        .mnt-win { animation: mntShake 1.1s infinite; }
        @keyframes mntShake { 0%, 49%, 64%, 100% { transform: translate(0, 0); } 52% { transform: translate(2px, 2px); } 57% { transform: translate(-1px, 0); } }
        .mnt-sparks path { stroke-dasharray: 9 40; stroke-dashoffset: 9; animation: mntSpark 1.1s infinite; }
        @keyframes mntSpark { 0%, 49% { stroke-dashoffset: 9; opacity: 0; } 50% { stroke-dashoffset: 9; opacity: 1; } 72% { stroke-dashoffset: -24; opacity: 1; } 78%, 100% { stroke-dashoffset: -26; opacity: 0; } }
        .mnt-lamp { animation: mntLamp 1.1s steps(2, jump-none) infinite; }
        @keyframes mntLamp { from { opacity: .25; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .mnt-art * { animation: none !important; } .mnt-sparks { display: none; } }
        @media (max-height: 420px) { .mnt-when, .mnt-tape { display: none; } }
      `}</style>
      <div className="mnt-grid" aria-hidden="true" />
      <div className="mnt-in">
        <img src={import.meta.env.BASE_URL + 'assets/cosmos-logo.webp'} alt="COSMOS'27 · Beyond Infinity" width={1532} height={527} className="mnt-logo" />
        <svg className="mnt-art" viewBox="0 0 540 260" role="img" aria-label="An astronaut hammering the website back into shape">
          <defs>
            <linearGradient id="mntSuit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#aebbd6" /></linearGradient>
            <linearGradient id="mntSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eef2fa" /><stop offset="1" stopColor="#8794b3" /></linearGradient>
            <linearGradient id="mntVisor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7cc4ff" /><stop offset=".5" stopColor="#1c3566" /><stop offset="1" stopColor="#0a1430" /></linearGradient>
          </defs>
          <ellipse cx="270" cy="244" rx="230" ry="10" fill="#000" opacity=".35" />

          {/* the arm that carries both gears on the side of the website, then the gears, tooth in tooth, turned by the wrench */}
          <path d="M408 126 L462 100 L493.2 139.9 L408 178" fill="none" stroke="#33456f" strokeWidth="13" strokeLinejoin="round" />
          <g className="mnt-gear-a"><g transform="translate(462 100) rotate(11.20)"><path d={gear(12, 30)} fill="#7d8db8" /><circle r="19" fill="none" stroke="#5d6c91" strokeWidth="3" />{[0, 90, 180, 270].map((a) => <circle key={a} cx="16" cy="0" r="3.4" fill="#0b1631" transform={`rotate(${a})`} />)}</g></g>
          <g className="mnt-gear-b"><g transform="translate(493.2 139.9) rotate(13.30)"><path d={gear(8, 20)} fill="#f5b942" />{[0, 120, 240].map((a) => <circle key={a} cx="10.5" cy="0" r="2.4" fill="#0b1631" transform={`rotate(${a})`} />)}</g><circle cx="493.2" cy="139.9" r="5" fill="#0b1631" /></g>
          <g className="mnt-wrench" ><g transform="translate(30 8)"><path d="M428 86 L436 86 L437 20 L427 20Z" fill="url(#mntSteel)" /><path d="M419 6 L427 14 L437 14 L445 6 L446 18 L438 28 L426 28 L418 18Z" fill="url(#mntSteel)" /><path d="M432 80l10 6v12l-10 6-10-6V86z" fill="url(#mntSteel)" /><circle cx="432" cy="92" r="4" fill="#0b1631" /></g></g>

          {/* the website, one panel hanging loose */}
          <g className="mnt-win">
            <rect x="188" y="62" width="226" height="172" rx="14" fill="#0b1631" stroke="#6f83b5" strokeWidth="2.5" />
            <path d="M188 88V76a14 14 0 0 1 14-14h198a14 14 0 0 1 14 14v12z" fill="#22335f" />
            <circle className="mnt-lamp" cx="204" cy="75" r="4" fill="#ff6b6b" /><circle cx="217" cy="75" r="4" fill="#f5b942" /><circle cx="230" cy="75" r="4" fill="#58e08c" />
            <rect x="246" y="70" width="150" height="10" rx="5" fill="#0b1631" />
            <rect x="202" y="178" width="60" height="44" rx="7" fill="#1b2b54" /><rect x="271" y="178" width="60" height="44" rx="7" fill="#1b2b54" /><rect x="340" y="178" width="60" height="44" rx="7" fill="#1b2b54" />
            <rect x="211" y="206" width="42" height="6" rx="3" fill="#5d6c91" /><rect x="280" y="206" width="42" height="6" rx="3" fill="#5d6c91" /><rect x="349" y="206" width="42" height="6" rx="3" fill="#5d6c91" />
            <rect x="202" y="100" width="198" height="68" rx="8" fill="#060d20" stroke="#33456f" strokeDasharray="5 5" />
            <g className="mnt-panel">
              <rect x="202" y="100" width="198" height="68" rx="8" fill="#2c427a" stroke="#8fa5dc" strokeWidth="2" />
              <circle cx="237" cy="134" r="16" fill="#0b1631" stroke="#dbe6ff" strokeWidth="2.5" /><ellipse cx="237" cy="134" rx="25" ry="7" fill="none" stroke="#dbe6ff" strokeWidth="2" transform="rotate(16 237 134)" />
              <rect x="276" y="119" width="104" height="10" rx="5" fill="#dbe6ff" /><rect x="276" y="138" width="72" height="7" rx="3.5" fill="#8fa5dc" />
              <circle cx="391" cy="109" r="3" fill="#dbe6ff" /><circle cx="391" cy="159" r="3" fill="#dbe6ff" />
            </g>
          </g>
          {/* the bolt being driven in */}
          <path d="M186 110h12v14h-12z" fill="url(#mntSteel)" /><path d="M178 106h8v22h-8z" fill="#dfe6f5" />

          {/* the astronaut */}
          <g className="mnt-body">
            <path d="M76 196l-6 36h22l6-32zM104 196l4 36h22l-6-38z" fill="url(#mntSuit)" /><path d="M66 230h28v10H62a6 6 0 0 1 4-10zM106 230h26a6 6 0 0 1 5 10h-31z" fill="#5d6c91" />
            <rect x="54" y="136" width="24" height="54" rx="9" fill="#5d6c91" />
            <rect x="68" y="130" width="62" height="74" rx="22" fill="url(#mntSuit)" />
            <rect x="84" y="164" width="32" height="20" rx="5" fill="#22335f" /><circle cx="92" cy="174" r="3" fill="#ff6b6b" /><circle cx="101" cy="174" r="3" fill="#58e08c" /><circle cx="110" cy="174" r="3" fill="#f5b942" />
            <circle cx="101" cy="102" r="35" fill="url(#mntSuit)" /><rect x="82" y="84" width="50" height="37" rx="17" fill="url(#mntVisor)" /><path d="M91 93q7-5 15-4" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".8" />
            <path d="M68 90a35 35 0 0 1 66 0z" fill="#f5b942" /><rect x="62" y="86" width="80" height="7" rx="3.5" fill="#d99a1e" />
            {/* the other arm, carrying the toolbox */}
            <path d="M43 212v-9h26v9" fill="none" stroke="#c3cde3" strokeWidth="4" strokeLinejoin="round" />
            <rect x="26" y="211" width="60" height="25" rx="4" fill="#d9534f" /><path d="M26 220h60" stroke="#8f2f2d" strokeWidth="2.5" /><rect x="50" y="216" width="12" height="8" rx="2" fill="#f5b942" />
            <path d="M79 148 L59 172 L56 192" fill="none" stroke="#8794b3" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round" /><path d="M79 148 L59 172 L56 192" fill="none" stroke="#dbe3f2" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" /><circle cx="56" cy="200" r="10.5" fill="#5d6c91" />
            {/* the hammer arm: its resting place is the blow itself */}
            <g className="mnt-arm">
              <path d="M150 161 L156 109" stroke="#b9793f" strokeWidth="8" strokeLinecap="round" />
              <path d="M139 103h38v26h-10l-4-5h-24z" fill="url(#mntSteel)" transform="translate(1 0)" />
              <path d="M121 150 L148 156" stroke="#dbe3f2" strokeWidth="19" strokeLinecap="round" /><circle cx="151" cy="155" r="11" fill="#5d6c91" />
            </g>
          </g>
          <g className="mnt-sparks" stroke="#ffd76a" strokeWidth="3.5" strokeLinecap="round" fill="none">
            <path d="M180 104L164 72" /><path d="M184 102L184 66" /><path d="M188 104L208 74" /><path d="M176 128L160 150" /><path d="M184 131L186 160" />
          </g>
        </svg>
        <span className="mnt-tape"><i aria-hidden="true" />Under maintenance<i aria-hidden="true" style={{ transform: 'scaleX(-1)' }} /></span>
        <h1 className="mnt-title">The arena is being upgraded</h1>
        <p className="mnt-text">We are working on the COSMOS'27 website right now. Please come back tomorrow.</p>
        <p className="mnt-when">Feb 11 – 12, 2027 · KPR Institute of Engineering and Technology</p>
      </div>
    </main>
  );
}
