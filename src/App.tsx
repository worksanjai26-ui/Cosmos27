import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useId } from 'react';
import { DeepSky, SkyMeteors } from './sky';
import { createPortal } from 'react-dom';
import { OrbMorph } from './orbMorph';
import {
  Rocket,
  Globe,
  Zap,
  Shield,
  Trophy,
  Users,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle,
  Menu,
      QrCode,
  Radio,
  Ticket,
  Home,
  MapPin,
  CalendarPlus,
  Megaphone,
  Award,
  Download,
  ScanLine,
  Youtube,
  Instagram,
  Linkedin,
  Phone,
  BedDouble,
  UtensilsCrossed,
  Moon,
  Sun,
  Sunrise,
  Crown as PatchCrown, Handshake as PatchHands, Cpu as PatchChip, BookOpen as PatchBook, Camera as PatchCamera, Utensils as PatchFood,
  Check
} from 'lucide-react';
import { Note } from './Note';
import { notify, capsName, CollegeField, collegeError } from './formKit';
import { peekSkipGate, clearSkipGate, openStaffPage, markEntered, siteStatus } from './siteSwitch';
import QRCode from 'qrcode';
import { CertLayout, cleanLayout, loadImg, drawOnTemplate, certificatesPdf, certificatePage, type CertPage } from './certificate';
import { listOverrides, listAnnouncements, addRegistration, recordVisit, Announcement, Overrides } from './adminData';
import {
  IDENTITY_DEMO, Profile, currentProfile, createProfile, signOutProfile, findProfile, qrPayload,
  isOptimusId, isCapsName, normalizeName, checkMember, MemberCheck, attendedEvents
} from './identity';
import {
  BACKEND_ENABLED, AuthUser, watchUser, signInWithGoogle, signOutUser, fetchMyProfile, createMyProfile,
  checkTeamMembers, submitRegistration, backendError, remoteOverrides, remoteAnnouncements, fetchMyPass, fetchQrToken,
  cachedProfile, cacheProfile, cachedQr, cacheQr, clearLocalSession, fetchMyStaff, fetchMyAccess, type StaffInfo,
  claimCertificates, fetchCertificateTemplate, submitFeedback, type CertificateClaim, type FeedbackAnswers,
  fetchGallery, fetchGalleryPhoto, type GalleryItem,
  stayAnswer, submitStaySurvey, type StayStatus, foodAnswer, submitFoodSurvey, type FoodStatus
} from './backend';
import { EVENT_SCHEDULE, KIND_LABEL, PASS_QUOTA, type EventKind, type MyPassData } from './schedule';
// Public-folder files are served under the Vite base (the repo sub-path on GitHub Pages, '/' in dev).
import { Magnetic } from './magnetic';
import { Equalizer } from './equalizer';
import { WorldIntro, filmWanted, prepWorldFilm, worldStill, type FilmFrom } from './worldIntro';
import { COSMOS_LOGO, ARENA_COLORS, COSMOS_LOGO_SM, PillButton, WorldPlanet, planetFlight, cosmosCursorCss } from './cosmos';
const BASE =import.meta.env.BASE_URL;
const ADMIN_HOP_KEY = 'optimus27.adminHop';

/* ------------------------------------------------------------------ *
 *  COSMOS'27  —  National Level Techno Fest
 *  KPR Institute of Engineering and Technology
 *
 *  Leaders (factions) and the events grouped under each:
 *    SUPERNOVA  → Hackathon                            (MAIN / FLAGSHIP)
 *    NEBULA   → Paper / Project / Poster Presentation
 *    BIGBANG  → Workshops
 *    ORBIT    → Non-Technical events
 * ------------------------------------------------------------------ */

// >>> Update this to the real fest start date/time when confirmed.
const EVENT_DATE = new Date('2027-02-11T09:00:00');
// Venue links used by the phone quick-info card and the footer.
const VENUE_MAP = 'https://www.google.com/maps/search/?api=1&query=11.0782,77.1386';
const FEST_ICS = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//COSMOS27//EN\r\nBEGIN:VEVENT\r\nUID:optimus27-fest@kpriet\r\nDTSTAMP:20270101T000000Z\r\nDTSTART;VALUE=DATE:20270211\r\nDTEND;VALUE=DATE:20270213\r\nSUMMARY:COSMOS\'27 - National Level Techno Fest\r\nLOCATION:KPR Institute of Engineering and Technology\\, Coimbatore\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'
);

// Audio: the orchestrated Transformers theme looping in the background, plus one transformation
// clip. Browsers allow audio only after a user gesture, so playback starts on the ENTER click.

const MUSIC_SRC = BASE + 'music/theme.mp3';
// The theme file is mastered very quietly (about -36 dB RMS, peaks near 8%), so it runs through a
// Web Audio gain stage; MUSIC_VOLUME / MUSIC_DUCKED are the fader on top of that boost.
const MUSIC_GAIN = 6;
const MUSIC_VOLUME = 1;
const MUSIC_DUCKED = 0.35;
// The transformation clip is cropped at play time to its busiest stretch (from..to, seconds into
// the file) and starts `delay` seconds after the intro begins, so its big hit (~2.4s into the
// file) lands on the 3D lock-in impact at INTRO_LOCK = 3.5s.
const TRANSFORM_SFX = { src: BASE + 'sfx/transform.mp3', from: 0.6, to: 3.6, delay: 1.8, volume: 0.95 };

type VehicleKind = 'car' | 'truck' | 'tank' | 'ambulance';

class ThemeMusic {
  private el: HTMLAudioElement | null = null;
  private fade = 0;
  private target = MUSIC_VOLUME;
  private sfx: HTMLAudioElement | null = null;
  private sfxTimers: number[] = [];
  private ctx: AudioContext | null = null;
  private ear: AnalyserNode | null = null;
  muted = false;

  start() {
    if (!this.el) {
      this.el = new Audio(MUSIC_SRC);
      this.el.loop = true;
      this.el.preload = 'auto';
      this.el.volume = 0;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        const boost = this.ctx.createGain();
        boost.gain.value = MUSIC_GAIN;
        this.ctx.createMediaElementSource(this.el).connect(boost);
        boost.connect(this.ctx.destination);
        // the equalizer listens to what is really playing
        this.ear = this.ctx.createAnalyser();
        this.ear.fftSize = 1024;
        this.ear.smoothingTimeConstant = 0.7;
        boost.connect(this.ear);
      }
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume();
    if (!this.sfx) {
      this.sfx = new Audio(TRANSFORM_SFX.src);
      this.sfx.preload = 'auto';
    }
    if (!this.muted) this.play();
  }

  /** the music's loudness per frequency right now; false when nothing is playing */
  levels = (out: Uint8Array<ArrayBuffer>) => {
    if (!this.ear || !this.el || this.el.paused) return false;
    this.ear.getByteFrequencyData(out);
    return true;
  };

  setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopTransform();
      clearInterval(this.fade);
      this.el?.pause();
    } else if (this.el) {
      this.play();
    }
  }

  // Resume, easing the volume toward the current target (full or ducked) so changes never jump.
  private play() {
    const el = this.el!;
    if (this.ctx?.state === 'suspended') this.ctx.resume();
    el.play().catch(() => {});
    clearInterval(this.fade);
    this.fade = window.setInterval(() => {
      const d = this.target - el.volume;
      el.volume = Math.abs(d) <= 0.025 ? this.target : el.volume + Math.sign(d) * 0.025;
      if (el.volume === this.target) clearInterval(this.fade);
    }, 40);
  }

  private duck(v: number) {
    this.target = v;
    if (this.el && !this.muted) this.play();
  }

  /** a world's entrance film is playing its own sound: the music steps back underneath it */
  dip(on: boolean) {
    this.duck(on ? 0.12 : MUSIC_VOLUME);
  }

  // Cropped transformation clip with short fades; the music dips underneath it.
  playTransform() {
    if (this.muted) return;
    this.stopTransform();
    if (!this.sfx) {
      this.sfx = new Audio(TRANSFORM_SFX.src);
      this.sfx.preload = 'auto';
    }
    const fx = this.sfx;
    const len = TRANSFORM_SFX.to - TRANSFORM_SFX.from;
    this.sfxTimers.push(window.setTimeout(() => {
      if (this.muted) return;
      fx.currentTime = TRANSFORM_SFX.from;
      fx.volume = 0;
      fx.play().catch(() => {});
      this.duck(MUSIC_DUCKED);
      const ramp = window.setInterval(() => {
        const elapsed = fx.currentTime - TRANSFORM_SFX.from;
        const fadeIn = Math.min(1, elapsed / 0.15);
        const fadeOut = Math.min(1, Math.max(0, (len - elapsed) / 0.6));
        fx.volume = Math.max(0, TRANSFORM_SFX.volume * Math.min(fadeIn, fadeOut));
        if (elapsed >= len) this.stopTransform();
      }, 30);
      this.sfxTimers.push(ramp);
    }, TRANSFORM_SFX.delay * 1000));
  }

  private stopTransform() {
    this.sfxTimers.forEach((id) => {
      clearTimeout(id);
      clearInterval(id);
    });
    this.sfxTimers = [];
    this.sfx?.pause();
    if (this.target !== MUSIC_VOLUME) this.duck(MUSIC_VOLUME);
  }

  shutdown() {
    this.muted = true;
    this.stopTransform();
    clearInterval(this.fade);
    [this.el, this.sfx].forEach((a) => {
      if (!a) return;
      a.pause();
      a.removeAttribute('src');
      a.load();
    });
    this.el = null;
    this.sfx = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.ear = null;
  }
}
const audioFX = new ThemeMusic();
// A dev hot-reload re-runs this module; stop the previous player so it can't keep playing.
(import.meta as { hot?: { dispose: (cb: () => void) => void } }).hot?.dispose(() => audioFX.shutdown());

/* ============================ THEME TOKENS ======================== */
type ThemeKey = 'amber' | 'rose' | 'purple' | 'cyan';

export const THEME: Record<ThemeKey, {
  text: string; ring: string; glow: string; chip: string;
  btn: string; grad: string; dot: string; hoverText: string;
  titleGrad: string;   // arena heading: white fading into the arena colour
}> = {
  // SuperNova: star gold
  amber:
  {
    text: 'text-supernova', hoverText: 'group-hover:text-supernova',
    ring: 'border-supernova/50', glow: 'shadow-[0_0_45px_rgba(245,185,66,0.3)]',
    chip: 'bg-supernova/15 text-supernova-light border-supernova/40',
    btn: 'tfb-c cz-wbtn wb-supernova',
    grad: 'from-supernova-light via-supernova to-supernova-deep', dot: 'bg-supernova',
    titleGrad: 'from-white via-supernova-light to-supernova'
  },
  // Nebula: nebula pink
  rose:
  {
    text: 'text-nebula', hoverText: 'group-hover:text-nebula',
    ring: 'border-nebula/50', glow: 'shadow-[0_0_45px_rgba(224,82,156,0.3)]',
    chip: 'bg-nebula/15 text-nebula-light border-nebula/40',
    btn: 'tfb-c cz-wbtn wb-nebula',
    grad: 'from-nebula-light via-nebula to-nebula-deep', dot: 'bg-nebula',
    titleGrad: 'from-white via-nebula-light to-nebula'
  },
  // BigBang: galaxy violet
  purple:
  {
    text: 'text-bigbang', hoverText: 'group-hover:text-bigbang',
    ring: 'border-bigbang/50', glow: 'shadow-[0_0_45px_rgba(168,116,255,0.3)]',
    chip: 'bg-bigbang/15 text-bigbang-light border-bigbang/40',
    btn: 'tfb-c cz-wbtn wb-bigbang',
    grad: 'from-bigbang-light via-bigbang to-bigbang-deep', dot: 'bg-bigbang',
    titleGrad: 'from-white via-bigbang-light to-bigbang'
  },
  // Orbit: planet blue
  cyan:
  {
    text: 'text-orbit', hoverText: 'group-hover:text-orbit',
    ring: 'border-orbit/50', glow: 'shadow-[0_0_45px_rgba(78,168,255,0.3)]',
    chip: 'bg-orbit/15 text-orbit-light border-orbit/40',
    btn: 'tfb-c cz-wbtn wb-orbit',
    grad: 'from-orbit-light via-orbit to-orbit-deep', dot: 'bg-orbit',
    titleGrad: 'from-white via-orbit-light to-orbit'
  }
};

/* ============================ COSMOS CURSOR ======================= */
// The cursor across the whole site: a small white four-point sparkle, tinted to the arena on its page (starlight
// blue on home). Over anything clickable it becomes a bigger glowing sparkle. The hotspot is the sparkle's centre.
const CURSOR_HEX: Record<ThemeKey, string> = {
  amber: '#f5b942',   // SuperNova
  rose: '#e0529c',    // Nebula
  purple: '#a874ff',  // BigBang
  cyan: '#4ea8ff'     // Orbit
};
// (the cursor itself is built in cosmos.tsx: cosmosCursorCss)

/* ============================ HERO DATA =========================== */
export type EventItem = {
  id: string; title: string;
  tag: string;            // the event's domain, shown in its facts strip
  team: string; prize: string;
  desc: string; rules: string[]; placeholder?: boolean;
  coordinators?: Contact[];   // student coordinators of this event (hackathon 4, others 2), set from the admin panel
  venue?: string;             // where it runs, set from the admin panel; until then the site says it is to be announced
  split?: number[];       // 1st / 2nd / 3rd prize, in rupees
  extra?: { label: string; value: string }[];   // more facts (duration, format …)
};
export type Hero = {
  key: string; name: string; role: string; faction: 'AUTOBOT' | 'DECEPTICON';
  tagline: string; lore: string; theme: ThemeKey; kind: 'main' | 'standard';
  colors: { primary: number; secondary: number; metal: number; visor: number; glow: number };
  features: {
    twinEyes?: boolean; singleEye?: boolean; horns?: boolean; doorWings?: boolean; cannon?: boolean; medicCross?: boolean;
    wheels?: boolean; stripes?: boolean; headlights?: boolean; spikes?: boolean; lightBar?: boolean; tallAntennae?: boolean; earHorns?: boolean;
  };
  // y lifts a hero onto a raised dais at its roster position.
  layout: { x: number; z: number; scale: number; y?: number };
  vehicle: VehicleKind;
  prizePool?: number;   // total across the leader's events, in rupees
  events: EventItem[];
};

export const HEROES: Hero[] = [
  {
    key: 'supernova',
    name: 'SUPERNOVA',
    role: 'THE BRIGHTEST STAR',
    faction: 'AUTOBOT',
    tagline: 'The Flagship Hackathon',
    lore: 'A star at the moment it outshines its whole galaxy. SuperNova is the flagship: CosmoHack, 24 non-stop hours where a team turns one idea into a working product and lets it burn brighter than everything around it.',
    theme: 'amber',
    kind: 'main',
    colors: { primary: 0xe0a812, secondary: 0x111317, metal: 0x3d424a, visor: 0x4cc3ff, glow: 0xffb21e },
    vehicle: 'car',
    features: { twinEyes: true, doorWings: true, wheels: true, stripes: true, headlights: true, earHorns: true },
    layout: { x: 7.6, z: -2.4, scale: 1.36 },
    prizePool: 60000,
    events: [
      {
        id: 'hackathon',
        title: 'COSMOHACK',
        tag: 'AI / ML · Web & App · IoT & Hardware · Open Innovation',
        team: '3 – 4 Members + Mentor (optional)',
        prize: '₹60,000',
        split: [30000, 20000, 10000],
        extra: [
          { label: 'Duration', value: '24 Hours · Non-stop' },
          { label: 'Dates', value: 'Feb 11 – 12, 2027' },
          { label: 'Format', value: 'Screening → Build → Demo' },
          { label: 'Support', value: 'Mentors all night' },
          { label: 'Meals', value: '₹100 · Lunch, dinner & breakfast' },
          { label: 'Refreshments', value: 'Day & night' },
          { label: 'Wi-Fi', value: 'Provided' },
          { label: 'Prize winners', value: 'Internship opportunities' }
        ],
        desc: 'The national-level flagship of COSMOS\'27. Pick a domain track and take an idea to a working product in 24 non-stop hours — mentors are on the floor through the night, checkpoints keep every team on course, and the best builds face the jury in a final live demo and pitch.',
        rules: [
          'Bring your own laptops and dev kits',
          'Fresh code only — no pre-built projects',
          'Round-based judging with a final live demo & pitch'
        ]
      }
    ]
  },
  {
    key: 'nebula',
    name: 'NEBULA',
    role: 'THE STAR NURSERY',
    faction: 'DECEPTICON',
    tagline: 'The Presentation Arena',
    lore: 'The cloud where new stars are born. Nebula is the presentation arena: bring your research, your build or your idea and give it shape in front of the panel.',
    theme: 'rose',
    kind: 'standard',
    colors: { primary: 0x737b89, secondary: 0x2c3039, metal: 0x9aa1ac, visor: 0xff2a1f, glow: 0xff3b24 },   // gunmetal (darker than Orbit's white)
    vehicle: 'truck',
    features: { twinEyes: true, horns: true, cannon: true, spikes: true },
    layout: { x: -7.6, z: -2.4, scale: 1.3 },
    prizePool: 40000,
    events: [
      {
        id: 'paper',
        title: 'PAPER PRESENTATION',
        tag: 'Technical Research',
        team: '2 – 3 Members',
        prize: '₹10,000',
        split: [5000, 3000, 2000],
        desc: 'Present your original research or technical paper to an expert panel. Judged on originality, depth and how well you explain and defend your work.',
        rules: [
          'Original research or technical work only',
          '5-minute presentation + Q&A',
          'Plagiarism check enforced'
        ]
      },
      {
        id: 'project',
        title: 'PROJECT PRESENTATION',
        tag: 'Technical Prototype · Working Model',
        team: '2 – 3 Members',
        prize: '₹10,000',
        split: [5000, 3000, 2000],
        desc: 'Bring a working model or prototype and demo it live. Walk the judges through the problem, your build and its real-world impact.',
        rules: [
          'Working model / prototype preferred',
          'Live demonstration + viva',
          'Poster or slide support allowed'
        ]
      },
      {
        id: 'poster',
        title: 'POSTER PRESENTATION',
        tag: 'Technical Visual · Poster Design',
        team: '2 – 3 Members',
        prize: '₹10,000',
        split: [5000, 3000, 2000],
        desc: 'Tell a complete technical story on a single poster, then walk the judges through it. Clarity, creativity and depth of concept carry the most weight.',
        rules: [
          'Single poster (A1 / as specified)',
          '5-minute walkthrough to judges',
          'Bring a printed copy on the day'
        ]
      },
      {
        id: 'presentation-4',
        title: 'PITCH IT UP',
        tag: 'Startup & Business Pitch',
        team: '2 – 3 Members',
        prize: '₹10,000',
        split: [5000, 3000, 2000],
        desc: 'Pitch a startup or product idea to the panel. Cover the problem, market, solution and business model in a tight, timed pitch.',
        rules: ['5-minute pitch', 'A short, focused pitch deck: problem, solution, market and business model', 'Prototype or mock-ups welcome']
      }
    ]
  },
  {
    key: 'bigbang',
    name: 'BIGBANG',
    role: 'THE FIRST SPARK',
    faction: 'DECEPTICON',
    tagline: 'Hands-on Workshops',
    lore: 'Everything starts with one spark. BigBang is the hands-on workshops, where new skills begin: led by industry mentors and finished with a certificate.',
    theme: 'purple',
    kind: 'standard',
    colors: { primary: 0x6a46c4, secondary: 0x2c2552, metal: 0x838a96, visor: 0xe25cff, glow: 0xc44dff },
    vehicle: 'tank',
    features: { singleEye: true, cannon: true, tallAntennae: true },
    layout: { x: 17.5, z: -10, scale: 1.24, y: 2.0 },   // far right, on a dais
    events: [
      {
        id: 'workshop-core',
        title: 'CYBERMOTION',
        tag: 'Cyber Security in Autonomous Systems',
        team: 'Individual',
        prize: 'Certificate of Completion',
        extra: [
          { label: 'Day', value: 'Day 1 · Feb 11' },
          { label: 'Resource person', value: 'Dr. VISHNU KUMAR K, Professor' }
        ],
        desc: 'How autonomous systems, from self-driving vehicles to drones and robots, are attacked and defended: the threats to their sensors, networks and control systems, and the security practices that keep them safe. Hands-on, with a certificate on completion.',
        rules: [
          'Bring your own laptop',
          'Limited seats',
          'Certificate on full attendance'
        ]
      },
      {
        id: 'workshop-track-2',
        title: 'DATAVERSE',
        tag: 'Hands-on Data Visualisation',
        team: 'Individual',
        prize: 'Certificate of Completion',
        extra: [
          { label: 'Day', value: 'Day 2 · Feb 12' },
          { label: 'Resource person', value: 'Mr. NAVEENKUMAR M, Assistant Professor' }
        ],
        desc: 'Turn raw data into pictures people understand: choosing the right chart, cleaning and shaping data, and building clear, interactive dashboards step by step. Hands-on, with a certificate on completion.',
        rules: ['Bring your own laptop', 'Limited seats', 'Certificate on full attendance']
      }
    ]
  },
  {
    key: 'orbit',
    name: 'ORBIT',
    role: 'THE GRAVITY OF FUN',
    faction: 'AUTOBOT',
    tagline: 'The Non-Technical Zone',
    lore: 'What keeps everything circling together. Orbit holds the lighter side of the fest: the non-technical events where creativity, reflexes and fun take the stage.',
    theme: 'cyan',
    kind: 'standard',
    colors: { primary: 0xf4f7fa, secondary: 0xd8121c, metal: 0x8a929c, visor: 0x3fe0ff, glow: 0x3fe0ff },   // medic white + red
    vehicle: 'ambulance',
    features: { twinEyes: true, medicCross: true, wheels: true, lightBar: true },
    layout: { x: -17.5, z: -10, scale: 1.24, y: 2.0 },   // far left, on a dais
    prizePool: 9000,
    events: [
      {
        id: 'gaming',
        title: 'FREE FIRE',
        tag: 'E-Sports · Free Fire Battle Royale',
        team: 'Solo / Squad',
        prize: '₹3,000',
        split: [1500, 1000, 500],
        desc: 'Drop in, loot up and be the last one standing. Classic battle royale matches run through the day, with placement and kills deciding the leaderboard and the final match played live on the big screen.',
        rules: ['Bring your own device with Free Fire installed', 'Classic battle royale (BR) matches', 'Fair play — cheating disqualifies the team']
      },
      {
        id: 'quiz-fun',   // id kept from the earlier quiz event: bookings, attendance and QR codes refer to it
        title: 'IPL AUCTION',
        tag: 'Cricket Mock Auction',
        team: 'Teams of 3',
        prize: '₹3,000',
        split: [1500, 1000, 500],
        extra: [
          { label: 'Format', value: 'Live mock auction' },
          { label: 'Purse', value: 'Virtual, equal for every franchise' },
          { label: 'Squad size', value: '20 players' },
          { label: 'Overseas limit', value: '6 players' }
        ],
        desc: 'Step into the owner\'s seat. Each team runs an IPL franchise with a virtual purse, bids live against rival owners for real cricketers and builds the strongest squad within the rules. Cricket knowledge, strategy and nerve under the hammer win it.',
        rules: [
          'Every franchise starts with the same virtual purse',
          'Build a squad of 20 players, with at most 6 overseas players',
          'Squads are rated on balance and value — the strongest squad wins'
        ]
      },
      {
        id: 'photography',
        title: 'PHOTOGRAPHY',
        tag: 'Creative · Photography',
        team: 'Individual',
        prize: '₹3,000',
        split: [1500, 1000, 500],
        desc: 'Capture the spirit of COSMOS\'27 through your lens — a photo series shot on the fest floor. Judged on storytelling, composition and creativity.',
        rules: ['Original content shot during the fest', 'Phones and cameras both allowed', 'Submit before the deadline on the day']
      }
    ]
  }
];

const heroByKey = (k: string | null) => HEROES.find((h) => h.key === k) || null;

// Header jumps (PASSES, LEADERS, MEET THE LEADERS): straight to the section, no glide through the page in
// between. The section's content then fades up briefly, so the jump reads as arriving on a new page.
let jumpSeq = 0;   // the latest header jump: an earlier jump's follow-up checks stand down when a new one starts
const jumpTo = (el: HTMLElement | null, offset?: number) => {
  if (!el) return;
  const seq = ++jumpSeq;
  sceneGate.glide = false;
  sceneGate.gliding = false;
  const margin = offset ?? (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  // The section's place in the page from its layout (offsetTop), not getBoundingClientRect: the arrival fade below
  // slides the section up 18px, and reading its moving box made the checks "correct" the scroll mid-slide (a jerk).
  const layoutTop = () => { let y = 0; for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop; return y; };
  const target = () => Math.max(0, layoutTop() - margin);
  const go = () => window.scrollTo({ top: target(), behavior: 'instant' as ScrollBehavior });
  go();
  // Hold the landing for a moment: a scroll still running from an earlier tap, or a section above settling its
  // height, would otherwise leave the page short of (or past) the section. The visitor's own scrolling wins.
  let mine = true;
  const yours = () => { mine = false; };
  const opts = { passive: true, once: true } as AddEventListenerOptions;
  window.addEventListener('wheel', yours, opts);
  window.addEventListener('touchstart', yours, opts);
  window.addEventListener('keydown', yours, opts);
  const check = () => { if (mine && seq === jumpSeq && el.isConnected && Math.abs(window.scrollY - target()) > 2) go(); };
  requestAnimationFrame(() => requestAnimationFrame(check));
  window.setTimeout(check, 180);
  window.setTimeout(() => {
    check();
    window.removeEventListener('wheel', yours);
    window.removeEventListener('touchstart', yours);
    window.removeEventListener('keydown', yours);
  }, 450);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = el.querySelector<HTMLElement>('[data-jump-in]') ?? el;
  box.classList.remove('jump-in');
  void box.offsetWidth;   // restart the animation
  box.classList.add('jump-in');
  window.setTimeout(() => box.classList.remove('jump-in'), 600);
};

type ThemeTok = (typeof THEME)[ThemeKey];
// Theme colour as hex, for glows (inline styles can't use Tailwind classes).
const hexOf = (t: ThemeTok) => CURSOR_HEX[(Object.keys(THEME) as ThemeKey[]).find((k) => THEME[k] === t) ?? 'amber'];

/* HUD boxes: the techno-fest page's DATES panel (gold-to-cyan edge, chamfered corners, cyan label with a
   diamond, big condensed value, gold sub-line, segment bar) as the one box style for event information. */
function HudBox({ label, children, className = '', inner = '', big = false, style }: {
  label?: React.ReactNode; children?: React.ReactNode; className?: string; inner?: string; big?: boolean; style?: React.CSSProperties;
}) {
  return (
    <div className={`hud-box ${big ? 'hud-box-lg' : ''} ${className}`} style={style}>
      <div className={`hud-box-in ${inner}`}>
        {label && <HudLabel>{label}</HudLabel>}
        {children}
      </div>
    </div>
  );
}
const HudLabel = ({ children }: { children: React.ReactNode }) => (
  <div className="hud-lbl"><span className="hud-dia" aria-hidden="true" />{children}</div>
);
// Five-segment bar; `on` segments lit (gold).
// `of` segments in all (5 unless given), the first `on` lit (gold).
const HudBar = ({ on, of = 5, className = '' }: { on: number; of?: number; className?: string }) => (
  <div className={`hud-seg ${className}`} aria-hidden="true">
    {Array.from({ length: of }, (_, b) => <span key={b} className={b < on ? 'is-on' : ''} />)}
  </div>
);

// Splits a fact into a big value and a small gold sub-line: "24 Hours · Non-stop" → 24 Hours / NON-STOP,
// "2 – 3 Members" → 2 – 3 / MEMBERS, "Dr. X, Professor" → Dr. X / PROFESSOR.
const splitFact = (v: string): { value: string; sub?: string } => {
  const dot = v.split(' · ');
  if (dot.length > 1) return { value: dot[0], sub: dot.slice(1).join(' · ') };
  const num = v.match(/^([\d][\d\s–-]*)\s+(.+)$/);
  if (num) return { value: num[1].trim(), sub: num[2] };
  const comma = v.split(', ');
  if (comma.length > 1) return { value: comma[0], sub: comma.slice(1).join(', ') };
  return { value: v };
};
const DAY_LABEL = (id: string): { value: string; sub: string } | null => {
  const s = EVENT_SCHEDULE[id];
  if (!s) return null;
  if (s.kind === 'hackathon') return { value: 'Day 1 – 2', sub: 'Feb 11 – 12' };
  return { value: `Day ${s.day + 1}`, sub: s.day ? 'Feb 12' : 'Feb 11' };
};
// When an event runs, from the published timetable (the Timeline section's schedules): technical events from
// 10 AM, the workshop 11:30 AM – 1 PM, non-technical events from 2 PM, the hackathon 10 AM Feb 11 to 11 AM Feb 12.
// An event whose admin-set facts already give a 'Time' keeps that instead.
const TIME_BY_KIND: Record<EventKind, { value: string; sub: string }> = {
  presentation: { value: '10:00 AM', sub: 'onwards' },
  workshop: { value: '11:30 AM', sub: 'to 1:00 PM' },
  nontech: { value: '2:00 PM', sub: 'onwards' },
  hackathon: { value: '10:00 AM', sub: 'Feb 11 to 11 AM Feb 12' }
};
const TIME_LABEL = (id: string) => { const s = EVENT_SCHEDULE[id]; return s ? TIME_BY_KIND[s.kind] : null; };
// Where an event runs: the venue set in the admin panel ("Hall · Block" shows the block underneath), or a note
// that it is coming.
const venueFact = (ev: EventItem): { label: string; value: string; sub?: string } => {
  const v = typeof ev.venue === 'string' ? ev.venue.trim() : '';
  if (!v) return { label: 'Venue', value: 'To be announced', sub: 'Updated soon' };
  const [value, ...rest] = v.split(' · ');
  return { label: 'Venue', value, ...(rest.length ? { sub: rest.join(' · ') } : {}) };
};
// The venue as one line, for the Time & venue box.
const venueLine = (ev: EventItem) => (typeof ev.venue === 'string' && ev.venue.trim() ? ev.venue.trim() : 'Venue to be announced');
type EventFact = { label: string; value: string; sub?: string; place?: string };
// The facts of an event, as label / value / sub: its day, time and venue (one box), team size and any extra facts
// (duration, format …).
const eventFacts = (ev: EventItem): EventFact[] => {
  const day = DAY_LABEL(ev.id);
  const time = (ev.extra ?? []).some((f) => /^tim(e|ing)$/i.test(f.label)) ? null : TIME_LABEL(ev.id);
  return [
    ...(day ? [{ label: 'Day', ...day }] : []),
    ...(time ? [{ label: 'Time & venue', ...time, place: venueLine(ev) }] : [venueFact(ev)]),
    { label: 'Team', ...splitFact(ev.team) },
    ...(ev.extra ?? []).filter((f) => f.label !== 'Dates' && f.label !== 'Day').map((f) => ({ label: f.label, ...splitFact(f.value) }))
  ];
};

// A prize amount that counts up from ₹0 when it scrolls into view (and rises into place as it does), like a
// scoreboard settling on the final figure. Writes the text directly each frame, so nothing else re-renders.
// Each amount (named by `id`) counts up once per visit: the first time it is seen after the site is opened. Scrolling
// back, switching pages or coming back from the admin panel / scanner shows the final figure (no replay).
const countedUp = new Set<string>();
const markCounted = (id: string) => { countedUp.add(id); };
function CountUp({ id, value, delay = 0, dur = 550 }: { id: string; value: number; delay?: number; dur?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (countedUp.has(id) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = inr(value); el.classList.add('cu-on'); return; }
    let raf = 0, timer = 0;
    el.textContent = inr(0);
    const run = () => {
      markCounted(id);
      el.classList.add('cu-on');
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - t0) / dur, 1);
        el.textContent = inr(Math.round(value * (1 - Math.pow(1 - p, 3))));   // easeOutCubic
        if (p < 1) raf = requestAnimationFrame(tick); else el.textContent = inr(value);
      };
      raf = requestAnimationFrame(tick);
      timer = window.setTimeout(() => { el.textContent = inr(value); }, dur + delay + 600);   // if frames are throttled
    };
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { io.disconnect(); timer = window.setTimeout(run, delay); }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [id, value, delay, dur]);
  return <span ref={ref} className="cu">{inr(value)}</span>;
}

// The event's prize: the pool as a big readout with the 1st / 2nd / 3rd split, each with its own bar;
// workshops (no cash prize) show the certificate instead.
function EventPrize({ ev, compact = false }: { ev: EventItem; compact?: boolean }) {
  const cash = ev.prize.startsWith('₹');
  const max = ev.split ? Math.max(...ev.split) : 1;
  return (
    <HudBox label={cash ? 'Prize pool' : 'Reward'} inner={compact ? 'px-4 py-3.5' : 'px-5 py-3.5'} className={compact ? 'mt-2.5' : ''}>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex items-baseline gap-x-2 gap-y-1 flex-wrap min-w-0">
          <span className={`hud-val ${compact ? 'text-3xl sm:text-4xl' : 'text-5xl'}`}>{cash ? <CountUp id={`ev:${ev.id}:pool`} value={Number(ev.prize.replace(/[^\d]/g, ''))} /> : 'Certificate'}</span>
          <span className="hud-sub">{cash ? 'Total' : 'Of completion'}</span>
        </div>
        {cash && ev.split && (
          <div className="flex gap-4 sm:gap-5">
            {ev.split.map((amt, k) => (
              <div key={k} className="min-w-[4.2rem]">
                <span className="hud-rank">{['1st', '2nd', '3rd'][k]}</span>
                <span className={`block text-sm sm:text-base font-black ${['pz-gold', 'pz-silver', 'pz-bronze'][k]}`}><CountUp id={`ev:${ev.id}:${k}`} value={amt} delay={80 + k * 70} /></span>
                <HudBar on={Math.max(1, Math.round((amt / max) * 5))} className="mt-1.5" />
              </div>
            ))}
          </div>
        )}
      </div>
      {!(cash && ev.split) && <HudBar on={5} className="mt-3" />}
    </HudBox>
  );
}

// An event's full briefing, shown on its world's page under the stage. Organised to be read top to bottom:
// the title, then one quiet strip with the essentials (when, where, team, how long), then the brief, the rules and
// the smaller details on the left, and the prize, the passes, the people to call and the way in on the right.
// Plain text in a few panels, no box per fact and no meter bars, so nothing competes for attention.
const BRIEF_KEY_FACTS = new Set(['Day', 'Time', 'Venue', 'Team', 'Duration', 'Reward']);
function EventBriefing({ ev, leader, btn, onRegister }: { ev: EventItem; leader: Hero; btn: string; onRegister: () => void }) {
  const kind = KIND_LABEL[EVENT_SCHEDULE[ev.id]?.kind ?? 'nontech'];
  const cash = ev.prize.startsWith('₹');
  // Workshops: the reward joins the essentials and the resource person takes the prize's place on the right.
  const resource = ev.extra?.find((f) => f.label === 'Resource person');
  // "Time & venue" is shown as two facts, so each reads on its own
  const all: EventFact[] = eventFacts(ev).filter((f) => f.label !== 'Resource person').flatMap((f) =>
    f.label === 'Time & venue' ? [{ label: 'Time', value: f.value, sub: f.sub }, { label: 'Venue', value: f.place ?? 'To be announced' }] : [f]);
  if (!cash) all.push({ label: 'Reward', value: 'Certificate', sub: 'Of completion' });
  const key = all.filter((f) => BRIEF_KEY_FACTS.has(f.label));
  const more = all.filter((f) => !BRIEF_KEY_FACTS.has(f.label));
  const people = ev.coordinators ?? [];
  // a long list of details (the hackathon's) goes in a strip of its own under both columns
  const moreRight = more.length > 2;
  // Event coordinators, set in the admin panel (Events tab); until then it says they are coming
  const coords = (
    <>
      <HudLabel>Event coordinators</HudLabel>
      {people.length
        ? <div className="mt-3"><ContactList people={people} accent="text-amber-300" /></div>
        : <div className="mt-2.5 flex items-center gap-2.5 text-sm text-slate-300"><Phone className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />Contact details will be updated soon.</div>}
    </>
  );
  return (
    <div className="brief-org">
      <div className="space-y-2">
        <HudLabel>{leader.name} · {kind}</HudLabel>
        <h3 className="hud-title brief-title">{ev.title}</h3>
        <p className="text-sm sm:text-base font-semibold text-amber-300">{ev.tag}</p>
      </div>

      {/* The essentials, side by side in one strip */}
      <HudBox inner="px-2 py-3.5" className="mt-4">
        <dl className="bf-grid" style={{ ['--n' as string]: key.length }}>
          {key.map((f) => (
            <div key={f.label} className="bf-item">
              <dt className="hud-rank">{f.label}</dt>
              <dd className="bf-val">{f.value}</dd>
              {f.sub && <dd className="bf-sub">{f.sub}</dd>}
            </div>
          ))}
        </dl>
      </HudBox>

      {/* the two columns end level: the shorter one's last panel grows, so no gap is left under either */}
      <div className="bf-cols mt-2.5 grid md:grid-cols-5 gap-2.5 items-stretch">
        {/* Left: what it is, the rules, and the smaller details */}
        <HudBox label="About the event" inner="px-5 py-4" className="bf-fill md:col-span-3 min-w-0">
          <p className="mt-2 text-slate-300 text-sm sm:text-[15px] leading-relaxed">{ev.desc}</p>
          <div className="bf-sep" />
          <HudLabel>Rules</HudLabel>
          <ol className="mt-2.5 space-y-2">
            {ev.rules.map((r, n) => (
              <li key={n} className="flex items-start gap-3 text-sm text-slate-200">
                <span className="hud-num">{String(n + 1).padStart(2, '0')}</span>
                <span className="leading-snug pt-px">{r}</span>
              </li>
            ))}
          </ol>
          {more.length > 0 && !moreRight && (
            <>
              <div className="bf-sep" />
              <HudLabel>Good to know</HudLabel>
              <dl className="bf-more">
                {more.map((f) => (
                  <div key={f.label}>
                    <dt className="hud-rank">{f.label}</dt>
                    <dd className="bf-more-v">{f.value}{f.sub && <span className="text-slate-400"> · {f.sub.toLowerCase()}</span>}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {/* who to call, under the rules (so the two columns come out about the same height) */}
          {!moreRight && <><div className="bf-sep" />{coords}</>}
        </HudBox>

        {/* Right: what is at stake, which passes cover it, and the way in */}
        <div className="md:col-span-2 flex flex-col gap-2.5 min-w-0">
          {cash ? <EventPrize ev={ev} /> : resource && (() => {
            const r = splitFact(resource.value);
            return (
              <HudBox label="Resource person" inner="px-5 py-4">
                <div className="mt-2 bf-val !text-2xl">{r.value}</div>
                {r.sub && <div className="mt-1 bf-sub">{r.sub}</div>}
              </HudBox>
            );
          })()}
          <HudBox label="Included in" inner="px-5 py-4" className="bf-fill flex-1">
            <div className="mt-2.5 flex flex-wrap gap-2">
              {passesFor(ev).map((p) => (
                <span key={p.id} className="pass-key" style={{ ['--c' as string]: CURSOR_HEX[p.theme] }}>
                  <i aria-hidden="true" />{p.name}<b>{inr(p.price)}</b>
                </span>
              ))}
            </div>
          </HudBox>
          <button onClick={onRegister} className={`bf-go w-full py-3.5 ${btn} font-black tracking-widest uppercase shadow-lg text-xs`}>
            GET A PASS FOR THIS EVENT
          </button>
        </div>
      </div>
      {/* a long list of details (the hackathon's) runs as one full-width strip under both columns, so neither
          column is left with an empty stretch */}
      {moreRight && (
        <HudBox label="Good to know" inner="px-5 py-4" className="mt-6">
          <dl className="bf-more bf-more-wide">
            {more.map((f) => (
              <div key={f.label}>
                <dt className="hud-rank">{f.label}</dt>
                <dd className="bf-more-v">{f.value}{f.sub && <span className="text-slate-400"> · {f.sub.toLowerCase()}</span>}</dd>
              </div>
            ))}
          </dl>
          <div className="bf-sep" />
          {coords}
        </HudBox>
      )}
    </div>
  );
}

// When a leader's events run: both days for the hackathon, else the days its events fall on.
const leaderWhen = (h: Hero) => {
  if (h.events.some((e) => EVENT_SCHEDULE[e.id]?.kind === 'hackathon')) return { value: 'Feb 11 – 12', sub: '24 hours' };
  const days = [...new Set(h.events.map((e) => EVENT_SCHEDULE[e.id]?.day).filter((d) => d !== undefined))].sort();
  if (days.length === 1) return { value: days[0] ? 'Feb 12' : 'Feb 11', sub: `Day ${days[0]! + 1}` };
  return { value: 'Feb 11 – 12', sub: 'Day 1 & 2' };
};

// Arena intel, beside the robot on a leader page: an energon reactor dial (the prize pool at its core, one
// glowing arc per event, each in its own colour, inside a slowly turning tick ring) above the
// events grouped by day. Pointing at an event lights its arc; choosing one opens its briefing.
const INTEL_DAY_COL = ['#c2cce3', '#8aa9ff'];
const INTEL_EV_COL = ['#f5b942', '#e0529c', '#a874ff', '#4ea8ff'];
function ArenaIntel({ hero, events, onPick }: { hero: Hero; events: EventItem[]; onPick: (i: number) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const cash = !!hero.prizePool;
  const when = leaderWhen(hero);
  const dayOf = (ev: EventItem) => (EVENT_SCHEDULE[ev.id]?.kind === 'hackathon' ? -1 : EVENT_SCHEDULE[ev.id]?.day ?? 0);
  // every event has a colour of its own (gold, pink, violet, blue), on its arc and on its row below
  const colOf = (ev: EventItem) => INTEL_EV_COL[Math.max(0, events.indexOf(ev)) % INTEL_EV_COL.length];
  // arcs: one per event round the dial, with small gaps between them
  const R = 92, C = 110, GAP = events.length > 1 ? 7 : 0;
  const span = 360 / events.length;
  const pt = (deg: number, r = R) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
  };
  const arc = (i: number) => {
    if (events.length === 1) return `M ${pt(0)} A ${R} ${R} 0 1 1 ${pt(359.99)}`;
    const a0 = i * span + GAP / 2, a1 = (i + 1) * span - GAP / 2;
    return `M ${pt(a0)} A ${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(a1)}`;
  };
  // events grouped by day (the list is already in day order)
  const groups: { key: number; items: { ev: EventItem; i: number }[] }[] = [];
  events.forEach((ev, i) => {
    const d = dayOf(ev);
    const g = groups.find((x) => x.key === d);
    if (g) g.items.push({ ev, i }); else groups.push({ key: d, items: [{ ev, i }] });
  });
  const groupLabel = (d: number) => (d < 0 ? 'Day 1 – 2 · Feb 11 – 12' : d ? 'Day 2 · Feb 12' : 'Day 1 · Feb 11');
  return (
    <div className="intel" onMouseLeave={() => setHot(null)}>
      <div className="flex items-center gap-3">
        <HudLabel>Arena at a glance</HudLabel>
        <span className="flex-1 h-px bg-gradient-to-r from-cyan-400/50 to-transparent" />
      </div>

      {/* Reactor dial */}
      <div className="intel-dial">
        <svg viewBox="0 0 220 220" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
          <g className="intel-ticks">
            {Array.from({ length: 60 }, (_, k) => (
              <line key={k} x1={C} y1={C - 108} x2={C} y2={C - (k % 5 ? 104 : 100)} transform={`rotate(${k * 6} ${C} ${C})`}
                stroke={k % 5 ? 'rgba(148,163,184,.35)' : 'rgba(200,215,255,.7)'} strokeWidth={k % 5 ? 1 : 1.6} />
            ))}
          </g>
          <circle cx={C} cy={C} r={R} fill="none" stroke="rgba(51,65,85,.55)" strokeWidth="10" />
          {events.map((ev, i) => (
            <path key={ev.id} d={arc(i)} fill="none" stroke={colOf(ev)} strokeWidth={hot === i ? 14 : 10}
              className={`intel-arc ${hot === null || hot === i ? 'is-lit' : ''}`} style={{ ['--ac' as string]: colOf(ev) }} />
          ))}
          <circle cx={C} cy={C} r="74" fill="none" stroke="rgba(138,169,255,.25)" strokeWidth="1" strokeDasharray="2 5" className="intel-inner" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {hot !== null ? (
            <>
              <span className="hud-rank">{DAY_LABEL(events[hot].id)?.value}</span>
              <span className="intel-core-sm">{events[hot].prize.startsWith('₹') ? events[hot].prize : 'Certificate'}</span>
              <span className="hud-sub">{events[hot].prize.startsWith('₹') ? 'Prize' : 'Reward'}</span>
            </>
          ) : (
            <>
              <span className="hud-rank">{String(events.length).padStart(2, '0')} {events.length === 1 ? 'event' : 'events'}</span>
              <span className="intel-core">{cash ? inr(hero.prizePool!) : 'Certified'}</span>
              <span className="hud-sub">{cash ? 'Prize pool' : 'Hands-on'}</span>
            </>
          )}
        </div>
      </div>
      <div className="mt-1 text-center hud-sub text-slate-300">{when.value} · {when.sub}</div>

      {/* Events by day */}
      <div className="mt-4 space-y-3">
        {groups.map((g) => (
          <div key={g.key}>
            <div className="intel-day-h" style={{ ['--ac' as string]: INTEL_DAY_COL[Math.max(0, g.key)] }}>
              <i aria-hidden="true" />{groupLabel(g.key)}
            </div>
            <div className="mt-1.5 space-y-1.5">
              {g.items.map(({ ev, i }) => (
                <button
                  key={ev.id}
                  type="button"
                  onMouseEnter={() => setHot(i)}
                  onFocus={() => setHot(i)}
                  onBlur={() => setHot(null)}
                  onClick={() => onPick(i)}
                  className={`intel-plate group ${hot === i ? 'is-hot' : ''}`}
                  style={{ ['--ac' as string]: colOf(ev) }}
                >
                  <span className="intel-plate-name">{ev.title}</span>
                  <ChevronRight className="w-4 h-4 shrink-0 intel-plate-go" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Event fields the admin panel may override (see adminData.ts).
export const EDITABLE_EVENT_FIELDS = ['title', 'tag', 'team', 'prize', 'desc', 'rules', 'placeholder', 'coordinators', 'venue'] as const;

/* Coordinators: student coordinators per event (4 for the hackathon, 2 for the others) (stored with the event's edits), and the overall
   student (3) and faculty (2) coordinators for the whole fest, shown on the main page. Set from the admin
   panel, Events tab. */
export type Contact = { name: string; phone: string; role?: string };
export const COORDINATORS_KEY = 'site:coordinators';
/** Student coordinators an event has: 4 for the hackathon, 2 for every other event. */
export const eventCoordinatorLimit = (eventId: string) => (eventId === 'hackathon' ? 4 : 2);
export const OVERALL_STUDENTS = 3;
export const OVERALL_FACULTY = 2;
/** A phone number as typed: digits, spaces, dashes and a leading +, 7 to 15 digits. */
export const isPhone = (p: string) => /^\+?[0-9][0-9 -]*$/.test(p) && (p.match(/[0-9]/g) ?? []).length >= 7 && (p.match(/[0-9]/g) ?? []).length <= 15;
/** Contacts from storage: trimmed, empty rows dropped, at most `max`. */
export const cleanContacts = (raw: unknown, max: number): Contact[] =>
  (Array.isArray(raw) ? raw : [])
    .map((c) => {
      const role = typeof c?.role === 'string' ? c.role.trim().replace(/\s+/g, ' ').slice(0, 40) : '';
      return {
        name: typeof c?.name === 'string' ? c.name.trim().replace(/\s+/g, ' ').slice(0, 60) : '',
        phone: typeof c?.phone === 'string' ? c.phone.trim().slice(0, 20) : '',
        ...(role ? { role } : {})   // only when set, so stored event coordinators keep their shape
      };
    })
    .filter((c) => c.name)
    .slice(0, max);
const OVERALL: { students: Contact[]; faculty: Contact[] } = { students: [], faculty: [] };
/** tel: link for a phone number as typed. */
const telHref = (p: string) => `tel:${p.replace(/[^0-9+]/g, '')}`;

// A list of coordinators with call links.
function ContactList({ people, accent }: { people: Contact[]; accent: string }) {
  return (
    <ul className="space-y-2">
      {people.map((c) => (
        <li key={c.name + c.phone} className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-100 truncate">{c.name}</span>
          {c.phone && (
            <a href={telHref(c.phone)} onClick={(e) => e.stopPropagation()} className={`shrink-0 inline-flex items-center gap-1.5 font-mono text-xs ${accent} hover:underline`}>
              <Phone className="w-3.5 h-3.5" /> {c.phone}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
/* Chief guests and sponsors, managed from the admin panel (Guests & sponsors tab). Stored as two rows of the
   same shared edits table as the event edits ('site:guests', 'site:sponsors'), each { items: [...] }. */
export const GUESTS_KEY = 'site:guests';
export const SPONSORS_KEY = 'site:sponsors';
export type Guest = { id: string; name: string; role: string; tag: string; photo: string; revealed: boolean };
export type Sponsor = { id: string; name: string; tier: string; logo: string; url: string; dark?: boolean };   // dark: a light logo shown on a navy plate
// Tiers in the order the site lists them; any other tier an admin types comes after these.
export const SPONSOR_TIERS = ['Title Sponsor', 'Presented By', 'Co-Presented By', 'Co-Sponsor', 'Associate Sponsor', 'Prize Sponsor', 'Technical Partner',
  'Knowledge Partner', 'Hospitality Partner', 'Media Partner', 'Merchandise Partner', 'Partner'];
export const GUEST_TAGS = ['Chief Guest', 'Guest of Honour', 'Special Guest', 'Keynote Speaker'];
// Until the organisers announce them: five encrypted slots, the chief guest and four more.
const GUESTS_DEFAULT: Guest[] = [
  { id: 'g1', name: '', role: '', tag: 'Chief Guest', photo: '', revealed: false },
  { id: 'g2', name: '', role: '', tag: 'Guest of Honour', photo: '', revealed: false },
  { id: 'g3', name: '', role: '', tag: 'Guest of Honour', photo: '', revealed: false },
  { id: 'g4', name: '', role: '', tag: 'Special Guest', photo: '', revealed: false },
  { id: 'g5', name: '', role: '', tag: 'Special Guest', photo: '', revealed: false }
];
let GUESTS: Guest[] = GUESTS_DEFAULT;
let SPONSORS: Sponsor[] = [];
/** Only pictures the site can show safely: an uploaded image (data URL) or an https link. */
export const safeImg = (u: unknown): string =>
  typeof u === 'string' && (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(u) || /^https:\/\/[^\s"'<>]+$/i.test(u)) ? u : '';
export const safeLink = (u: unknown): string => {
  if (typeof u !== 'string' || !u.trim()) return '';
  try { const x = new URL(/^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`); x.protocol = 'https:'; return x.toString(); } catch { return ''; }
};
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
export const readGuests = (data: Record<string, unknown> | undefined): Guest[] =>
  Array.isArray(data?.items) ? (data!.items as Record<string, unknown>[]).map((g, i) => ({
    id: str(g.id, 40) || `g${i}`, name: str(g.name, 80), role: str(g.role, 160), tag: str(g.tag, 40) || 'Guest',
    photo: safeImg(g.photo), revealed: g.revealed !== false
  })) : [];
export const readSponsors = (data: Record<string, unknown> | undefined): Sponsor[] =>
  Array.isArray(data?.items) ? (data!.items as Record<string, unknown>[]).map((x, i) => ({
    id: str(x.id, 40) || `s${i}`, name: str(x.name, 80), tier: str(x.tier, 40) || 'Partner', logo: safeImg(x.logo), url: safeLink(x.url)
  })).filter((x) => x.name || x.logo) : [];

/* Social links shown in the footer, set from the admin panel (Events tab). Empty until an admin adds them. */
export const SOCIAL_KEY = 'site:social';
export const SOCIAL_NETWORKS = [
  { id: 'linkedin', label: 'LinkedIn', icon: Linkedin, hosts: ['linkedin.com', 'lnkd.in'] },
  { id: 'instagram', label: 'Instagram', icon: Instagram, hosts: ['instagram.com', 'instagr.am'] },
  { id: 'youtube', label: 'YouTube', icon: Youtube, hosts: ['youtube.com', 'youtu.be'] }
] as const;
export type SocialId = (typeof SOCIAL_NETWORKS)[number]['id'];
const SOCIAL: Partial<Record<SocialId, string>> = {};
// Used until an admin sets a link: KPRIET's own pages.
const SOCIAL_DEFAULTS: Record<SocialId, string> = {
  youtube: 'https://www.youtube.com/@KPRIETonline',
  instagram: 'https://www.instagram.com/kprietonline/',
  linkedin: 'https://www.linkedin.com/school/kprietonline/posts/?feedView=all'
};
/** The link as a safe https URL on that network's own site, or '' if it is not one. */
export const cleanSocialUrl = (id: SocialId, raw: unknown): string => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
    const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');
    const net = SOCIAL_NETWORKS.find((n) => n.id === id)!;
    if (!net.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return '';
    u.protocol = 'https:';
    return u.toString();
  } catch { return ''; }
};

// Layers admin edits over the built-in data above, in place.
const applyOverrides = (overrides: Overrides) => {
  for (const [id, data] of Object.entries(overrides)) {
    if (id === SOCIAL_KEY) {
      for (const n of SOCIAL_NETWORKS) SOCIAL[n.id] = cleanSocialUrl(n.id, data[n.id]);
      continue;
    }
    if (id === COORDINATORS_KEY) {
      OVERALL.students = cleanContacts(data.students, OVERALL_STUDENTS);
      OVERALL.faculty = cleanContacts(data.faculty, OVERALL_FACULTY);
      continue;
    }
    if (id === GUESTS_KEY) { const g = readGuests(data); GUESTS = g.length ? g : GUESTS_DEFAULT; continue; }
    if (id === SPONSORS_KEY) { SPONSORS = readSponsors(data); continue; }
    if (id.startsWith('hero:')) {
      const h = heroByKey(id.slice(5));
      if (h && typeof data.prizePool === 'number') h.prizePool = data.prizePool;
      continue;
    }
    const ev = HEROES.flatMap((h) => h.events).find((e) => e.id === id);
    if (!ev) continue;
    for (const f of EDITABLE_EVENT_FIELDS) if (f in data) (ev as Record<string, unknown>)[f] = data[f];
    if ('coordinators' in data) ev.coordinators = cleanContacts(data.coordinators, eventCoordinatorLimit(ev.id));
  }
};

/* ============================ FEST PASSES ========================= */
export type PassId = 'hackathon' | 'oneday' | 'twoday' | 'exclusive';
type FestPass = {
  id: PassId; name: string; price: number; theme: ThemeKey; badge?: string;
  blurb: string; perks: string[]; valid: string;
  team?: { min: number; max: number };  // priced per member; one registration covers the whole team
  pickDay?: boolean;                    // valid on a single day the holder chooses
  hackathon: boolean;                   // includes the CosmoHack
};
export const FEST_DAYS = ['FEB 11', 'FEB 12'];
export const PASSES: FestPass[] = [   // listed by price: ₹499 · ₹499 · ₹399 · ₹299
  {
    id: 'hackathon', name: 'HACKATHON PASS', price: 499, theme: 'amber', badge: 'FLAGSHIP',
    blurb: 'Entry to the 24-hour CosmoHack for your whole team.',
    perks: ['24-hour hackathon · teams of 3 – 4 (mentor optional)', 'Lunch, dinner & breakfast: ₹100 food token', 'Refreshments day & night · Wi-Fi', '₹499 for each team member'],
    valid: 'FEB 11 – 12 · 24 HOURS', team: { min: 3, max: 4 }, hackathon: true
  },
  {
    id: 'exclusive', name: 'EXCLUSIVE PASS', price: 499, theme: 'rose', badge: 'ALL ACCESS',
    blurb: 'Every event at COSMOS\'27 except the hackathon.',
    perks: ['All presentations', 'All workshops', 'All non-technical events', 'Valid on Feb 11 & Feb 12'],
    valid: 'FEB 11 & FEB 12', hackathon: false
  },
  {
    id: 'twoday', name: 'TWO-DAY PASS', price: 399, theme: 'purple',
    blurb: 'Both days of the fest, double the events.',
    perks: ['2 of the 4 presentations', '2 workshops', '2 non-technical events', 'Valid on Feb 11 & Feb 12'],
    valid: 'FEB 11 & FEB 12', hackathon: false
  },
  {
    id: 'oneday', name: 'ONE-DAY PASS', price: 299, theme: 'cyan',
    blurb: 'A day of technical and fun events on Feb 11 or Feb 12.',
    perks: ['1 of the 2 presentations that day', '1 workshop', '1 non-technical event', 'Valid on one day: Feb 11 or Feb 12'],
    valid: '', pickDay: true, hackathon: false
  }
];
const passById = (id: PassId) => PASSES.find((p) => p.id === id)!;
// Passes that grant entry to an event: the hackathon needs a hackathon pass, everything else any other pass.
const passesFor = (ev: EventItem) => PASSES.filter((p) => (ev.id === 'hackathon' ? p.hackathon : p.id !== 'hackathon'));
export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');

/* ====================== EVENT BOOKING (ONE / TWO-DAY) ===================== */
const eventTitle = (id: string) => HEROES.flatMap((h) => h.events).find((e) => e.id === id)?.title ?? id;
const PICK_KINDS = ['presentation', 'workshop', 'nontech'] as const;
const KIND_PLURAL: Record<(typeof PICK_KINDS)[number], string> = { presentation: 'PRESENTATIONS', workshop: 'WORKSHOPS', nontech: 'NON-TECHNICAL' };

// What the pass allows: the One-Day and Two-Day passes need their events booked up front; the
// Exclusive pass simply includes every event except the hackathon.
function EventPicker({ pass, day, selected, onChange, ring, text }: {
  pass: 'oneday' | 'twoday'; day: number; selected: string[]; onChange: (ids: string[]) => void; ring: string; text: string;
}) {
  const quota = PASS_QUOTA[pass];
  const count = (k: EventKind) => selected.filter((id) => EVENT_SCHEDULE[id]?.kind === k).length;
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="space-y-4 lg:space-y-2.5">
      <p className="text-[11px] text-slate-400">
        Book your events now: you can only attend the events you pick, and your QR shows them at the door.
        {pass === 'oneday' ? ` Only events on ${FEST_DAYS[day]} are listed.` : ` One of each kind per day: one presentation and one non-technical event on ${FEST_DAYS[0]}, and one of each on ${FEST_DAYS[1]}.`}
      </p>
      {PICK_KINDS.map((kind) => {
        const full = count(kind) >= quota[kind];
        const options = Object.entries(EVENT_SCHEDULE).filter(([, s]) => s.kind === kind && (pass === 'twoday' || s.day === day));
        return (
          <div key={kind}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-mono text-slate-400">{KIND_PLURAL[kind]}</span>
              <span className={`text-[10px] font-mono font-bold tracking-widest ${full ? text : 'text-slate-500'}`}>{count(kind)} / {quota[kind]} PICKED</span>
            </div>
            <div className="grid gap-1.5 lg:grid-cols-2">
              {options.map(([id, s]) => {
                const on = selected.includes(id);
                // two-day pass: one of each kind per day, so another event of this kind on the same day locks it
                const dayTaken = pass === 'twoday' && selected.some((x) => x !== id && EVENT_SCHEDULE[x]?.kind === kind && EVENT_SCHEDULE[x]?.day === s.day);
                const locked = !on && (full || dayTaken);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    disabled={locked}
                    onClick={() => toggle(id)}
                    className={`w-full flex items-center justify-between gap-3 text-left px-3 py-2.5 lg:py-2 rounded-xl border transition-colors ${on ? `${ring} bg-slate-950` : 'border-slate-800 bg-slate-950/80 hover:border-slate-600'} ${locked ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={`shrink-0 w-4 h-4 rounded border flex items-center justify-center ${on ? `${ring} ${text}` : 'border-slate-600'}`}>
                        {on && <CheckCircle className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-xs font-bold tracking-wide text-slate-100 truncate">{eventTitle(id)}</span>
                    </span>
                    <span className="shrink-0 text-[10px] font-mono tracking-widest text-slate-400">{FEST_DAYS[s.day]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ==================== QUALITY TIER AND PAGE STATE ==================== */
 // (the old Three.js scene is gone: the site's sky is flat CSS/SVG, see CosmosBackdrop and CybertronWorld)
type QualityTier = 'low' | 'mid' | 'high';
let cachedTier: QualityTier | null = null;
const detectQualityTier = (width: number = window.innerWidth): QualityTier =>
  (cachedTier ??= probeQualityTier(width));
const probeQualityTier = (width: number): QualityTier => {
  const q = new URLSearchParams(window.location.search).get('quality');
  if (q === 'low' || q === 'mid' || q === 'high') return q;
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && window.matchMedia('(pointer: coarse)').matches);
  const cores = navigator.hardwareConcurrency || 8;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* no WebGL info — fall back to the other hints */ }
  if (mobile || cores <= 4 || mem <= 4) return 'low';
  // Every Intel integrated GPU (HD, UHD, Iris, Xe) goes to lite: measured ~24 fps with bloom vs a steady cap without.
  if (/SwiftShader|llvmpipe|Software|Basic Render|Mali|Adreno|PowerVR|Intel(?!.*Arc)/i.test(gpu)) return 'low';
  // Privacy browsers (Brave, Firefox resist-fingerprinting) hide or fake the GPU name. Without a
  // name we can trust, a machine with 8 or fewer cores is most likely a laptop on integrated
  // graphics, so it starts light instead of stuttering until the render loop sheds effects.
  const discrete = /NVIDIA|GeForce|Quadro|RTX|GTX|Radeon (RX|Pro)|Arc/i.test(gpu);
  const hiddenGpu = !discrete && (!gpu || /Generic|ANGLE \(Google/i.test(gpu) || !!(navigator as Navigator & { brave?: unknown }).brave);
  if (hiddenGpu && cores <= 8) return 'low';
  if (!gpu || width < 1024 || /Radeon(\(TM\))? Graphics|Vega|Generic|ANGLE \(Google/i.test(gpu)) return 'mid';
  return 'high';
};

// Lets the stylesheet drop paint-heavy decoration (filters, blurs, particles) on weaker devices.
if (typeof document !== 'undefined') document.documentElement.classList.add(`tier-${detectQualityTier()}`);

// Scroll-driven "events stage": the events section writes which leader is on stage and where
// (u: −1 = left screen edge, +1 = right edge, beyond ±1 = off screen). Mutated in place on scroll,
// read every frame, so scrolling never re-renders React.
// Set while opaque page content hides the whole 3D scene (the techno-fest + prize sections filling
// the screen, or the certificate page's backdrop). The render loop idles then, which frees the
// GPU / CPU for scrolling on phones and integrated-graphics laptops.
export const sceneGate = { scroll: false, page: false, glide: false, gliding: false };   // gliding: any header jump in progress
// The arena's announcement board reads the admin panel's announcements from here (newest first); the page sets
// them and calls redraw, which the scene provides while it is mounted.
export const boardFeed: { items: { message: string; date: string }[]; redraw: (() => void) | null } = { items: [], redraw: null };
// While the first-time EXPLORE transition runs it drives the techno-fest vars itself (time-based),
// so the section's own scroll handler stands aside.
const tfDrive = { on: false };

/* User-scroll lock for the scripted switches (EXPLORE, the way back). A touchpad swipe is one gesture to the
   browser: when its first event is not cancelled (the home page has nothing to scroll, so nothing cancels it), the
   rest of the swipe, momentum included, can no longer be cancelled at all and keeps scrolling the page natively,
   fighting the switch's own glide on every frame. That was the touchpad-only lag. overflow: hidden on the root stops
   every kind of user scrolling (touchpad, wheel, touch, keys) while still letting the glide move the page with
   scrollTo. Set inline on <html> only: cheap, and separate from the popups' lock on <body>. */
const scrollLock = new Set<string>();
// Phones and tablets: touch screens up to 1024 px, or any screen under 768 px.
const touchSmall = () => window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)').matches;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// EXPLORE (home -> techno-fest) glides everywhere (phones: a lighter, shorter glide) unless the visitor prefers less
// motion. The way back glides on laptops only: on phones it jumps, because the reverse glide made scrolling back up stick.
const exploreGlides = () => !reducedMotion();
const backGlides = () => !reducedMotion() && !touchSmall();
// High-pixel screens (a 1440p / 4K monitor, or 125–150 % scaling on one: over ~3.5 million physical pixels) glide
// between the home page and the techno-fest page in a lighter mode: the full-screen layers the browser blends on
// every frame of the 1 s switch cost in proportion to the pixels, which is what made big monitors stutter while
// laptops stayed smooth. The full look comes back the moment the switch lands.
const lockUserScroll = (why: string, on: boolean) => {
  if (on) scrollLock.add(why); else scrollLock.delete(why);
  document.documentElement.style.overflow = scrollLock.size ? 'hidden' : '';
  // while a switch glides the page's scroll watchers and the orbiting planets pause (html.cz-glide). Set two frames in:
  // the class restyles the hero, and doing that in the first frame held the glide's start back
  if (why === 'switch') {
    const mark = () => document.documentElement.classList.toggle('cz-glide', scrollLock.has('switch'));
    if (on) requestAnimationFrame(() => requestAnimationFrame(mark)); else mark();
  }
};

/* A hard flick of the wheel or touchpad keeps sending scroll events for a moment after it ends (momentum). When a
   switch lands mid-flick, those leftovers would scroll the new page on past where it should stop. This swallows only
   the dying leftovers: it lets go as soon as the input is quiet for a moment, after at most 0.6 s, or the moment a
   NEW swipe starts (a finger down, or wheel steps that grow again instead of fading), so a visitor who scrolls on
   purpose right after landing is never stuck. lastInput: when the last wheel / touch event of the flick arrived. */
const holdScrollMomentum = (lastInput: number) => {
  const QUIET = 160, MAX = 600;
  const t0 = performance.now();
  let last = lastInput, prevAbs = Infinity, done = false;
  if (t0 - last > QUIET) return;   // no flick going on (e.g. the switch came from a click)
  const opts = { capture: true, passive: false } as const;
  const release = () => {
    if (done) return;
    done = true;
    clearInterval(timer);
    window.removeEventListener('wheel', note, opts);
    window.removeEventListener('touchmove', note, opts);
    window.removeEventListener('touchstart', release, true);
    window.removeEventListener('keydown', release, true);
    lockUserScroll('momentum', false);
  };
  const note = (e: Event) => {
    const now = performance.now();
    if (e.type === 'wheel') {
      const abs = Math.abs((e as WheelEvent).deltaY);
      // momentum only ever fades; steps that grow again (after a short settle) are the visitor scrolling anew
      if (now - t0 > 90 && abs > prevAbs * 1.25 + 2) { release(); return; }
      prevAbs = abs;
    }
    last = now;
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();   // the site's own smooth-wheel and page handlers must not see it either
  };
  window.addEventListener('wheel', note, opts);
  window.addEventListener('touchmove', note, opts);
  window.addEventListener('touchstart', release, true);
  window.addEventListener('keydown', release, true);
  lockUserScroll('momentum', true);
  const timer = window.setInterval(() => {
    const now = performance.now();
    if (now - last > QUIET || now - t0 > MAX) release();
  }, 40);
};

/* Touchpad or mouse wheel? Touchpads send a stream of small, often fractional steps (and their momentum keeps the
   stream going); a mouse wheel sends whole notches (multiples of 120 in wheelDelta, about 100 px or more each).
   Touchpad scrolling is already smooth, so the site leaves it to the browser's own fast scrolling. */
let touchpadUntil = 0;
const isTouchpad = (e: WheelEvent) => {
  const now = performance.now();
  if (e.deltaMode !== 0) return false;   // lines / pages: a classic mouse wheel
  const wd = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
  const notch = wd ? Math.abs(wd) >= 120 && wd % 120 === 0 : Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY);
  if (!notch || e.deltaX !== 0) touchpadUntil = now + 350;   // the rest of this swipe (and its momentum) is the touchpad too
  return now < touchpadUntil;
};

/* The four worlds are read one at a time: a flick of the wheel or touchpad, soft or hard, moves exactly one world, and
   scrolling in from the title above (or the passes below) always stops at the first (or last) world. While a move
   runs, and while the leftovers of that same flick are still arriving, further input is swallowed; a new flick, or
   a mouse wheel that keeps turning, moves on. Past either end the page scrolls normally again. Laptops only: phones
   show the worlds as a plain list, and with reduced motion the page simply scrolls. */
const worldGlide = { on: false };
const installWorldSteps = (stage: () => HTMLElement | null, n: number) => {
  if (reducedMotion() || !window.matchMedia('(pointer: fine)').matches) return () => {};
  const QUIET = 130, NUDGE = 24;
  let recent: { t: number; abs: number }[] = [], peak = 0;   // the flick so far: its last moments and its strongest push
  let raf = 0, prevY = window.scrollY, lastWheel = -1e9, sum = 0, landed = -1e9, done = true, leaving = false, quiet = 0;
  const stops = () => {
    const el = stage();
    if (!el || !el.offsetHeight || page2.restHidden || tfDrive.on) return null;
    const first = el.getBoundingClientRect().top + window.scrollY - 80;
    return { first, gap: (el.offsetHeight - (window.innerHeight - 80)) / (n - 1) };
  };
  const hold = (on: boolean) => lockUserScroll('worlds', on);
  const glide = (to: number) => {
    cancelAnimationFrame(raf);
    const from = window.scrollY, t0 = performance.now(), ms = Math.min(620, 260 + Math.abs(to - from) * 0.55);
    worldGlide.on = true; done = true; leaving = false; hold(true);
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 3);
      window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' as ScrollBehavior });
      if (k < 1) { raf = requestAnimationFrame(step); return; }
      worldGlide.on = false; landed = performance.now(); prevY = window.scrollY; settle();
    };
    raf = requestAnimationFrame(step);
  };
  // the page is handed back once the flick has gone quiet
  const settle = () => {
    clearTimeout(quiet);
    quiet = window.setTimeout(() => { if (worldGlide.on) return; if (performance.now() - lastWheel >= QUIET) hold(false); else settle(); }, QUIET);
  };
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    // the input's own clock, not ours: a busy moment on the page must not split one flick into two
    const now = e.timeStamp || performance.now(), fresh = now - lastWheel > QUIET, abs = Math.abs(e.deltaY);
    // leftovers of a flick only ever fade; a stronger push is a new flick, and steps that stay strong are the visitor
    // scrolling on
    if (fresh) { recent = []; peak = 0; leaving = false; }
    const grew = recent.length > 2 && abs > Math.max(...recent.map((q) => q.abs)) * 1.5 + 8, steady = abs >= peak * 0.8;
    peak = Math.max(peak, abs);
    recent = [...recent.filter((q) => now - q.t < 120), { t: now, abs }];
    lastWheel = now;
    if (document.body.style.overflow === 'hidden' || leaving) return;
    const s = stops();
    if (!s) return;
    const y = window.scrollY, at = (y - s.first) / s.gap, down = e.deltaY > 0;
    if (!worldGlide.on && (at < -0.01 || at > n - 1 + 0.01)) return;
    const swallow = () => { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); };
    if (worldGlide.on) { swallow(); return; }
    if (fresh || (grew && now - landed > 90) || (steady && now - landed > 450)) { if (done) { done = false; sum = 0; peak = abs; } }
    if (done) { swallow(); settle(); return; }
    const next = down ? Math.floor(at + 0.02) + 1 : Math.ceil(at - 0.02) - 1;
    if (next < 0 || next > n - 1) { leaving = true; clearTimeout(quiet); hold(false); return; }   // out at either end
    swallow();
    sum += e.deltaY;
    if (Math.abs(sum) >= NUDGE) glide(s.first + next * s.gap);
  };
  const onScroll = () => {
    const y = window.scrollY, was = prevY;
    prevY = y;
    if (worldGlide.on || performance.now() - lastWheel > 260 || y === was) return;
    const s = stops();
    if (!s) return;
    const reach = window.innerHeight * 0.3, last = s.first + (n - 1) * s.gap;
    if (y > was && was < s.first - 2 && y >= s.first - reach) glide(s.first);
    else if (y < was && was > last + 2 && y <= last + reach) glide(last);
  };
  window.addEventListener('wheel', onWheel, { passive: false, capture: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    cancelAnimationFrame(raf); clearTimeout(quiet); worldGlide.on = false; hold(false);
    window.removeEventListener('wheel', onWheel, { capture: true });
    window.removeEventListener('scroll', onScroll);
  };
};

/* Smooth wheel scrolling (mouse wheels on desktop; touchpads and phones already glide natively). Each wheel step moves
   a target; the page eases towards it every frame. It steps aside whenever something else scrolls the page (a
   header jump, the keyboard, a page switch), inside popups and other inner scroll areas, while a scroll lock or a
   page transition is on, and for visitors who prefer less motion. */
const installSmoothWheel = () => {
  if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const root = document.documentElement;
  let target = 0, current = 0, raf = 0, lastT = 0, lastSet = -1;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; lastSet = -1; };
  const step = (t: number) => {
    // someone else moved the page since our last frame: let them have it
    if (worldGlide.on || (lastSet >= 0 && Math.abs(window.scrollY - lastSet) > 3)) { stop(); return; }
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;
    current += (target - current) * (1 - Math.exp(-dt * 13));
    if (Math.abs(target - current) < 0.6) current = target;
    window.scrollTo({ top: current, behavior: 'instant' as ScrollBehavior });
    lastSet = window.scrollY;
    if (current !== target) raf = requestAnimationFrame(step); else { raf = 0; lastSet = -1; }
  };
  const innerScroller = (el: Element | null, dy: number) => {
    for (let n = el instanceof Element ? el : null; n && n !== document.body && n !== root; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) {
        if ((dy < 0 && n.scrollTop > 0) || (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return true;
      }
    }
    return false;
  };
  const onWheel = (e: WheelEvent) => {
    if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || tfDrive.on) return;
    if (isTouchpad(e)) { if (raf) stop(); return; }   // touchpad: the browser's own (threaded) scrolling, untouched
    if (document.body.style.overflow === 'hidden' || root.style.overflow === 'hidden') return;
    const max = root.scrollHeight - window.innerHeight;
    if (max <= 2) return;   // nothing to scroll (the home screen: its own wheel handling opens the site)
    if (innerScroller(e.target as Element, e.deltaY)) return;
    const d = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
    if (!raf) { target = current = window.scrollY; }
    const next = Math.min(max, Math.max(0, target + d));
    if (next === target && (target === 0 || target === max)) return;   // at an end: let the page react (e.g. back to home)
    target = next;
    e.preventDefault();
    if (!raf) { lastT = performance.now(); lastSet = -1; raf = requestAnimationFrame(step); }
  };
  window.addEventListener('wheel', onWheel, { passive: false });
  return () => { stop(); window.removeEventListener('wheel', onWheel); };
};
// The second page (techno fest → footer) while the hero page is up: kept laid out but hidden (content-visibility),
// so EXPLORE only reveals it. Nothing may measure it while hidden, or the browser lays it all out again.
// restHidden: everything below the techno-fest headline, which also stays hidden while EXPLORE or the way back
// glides (only the headline is on screen then). Scroll handlers that measure sections down there check it: a
// measurement inside the hidden part makes the browser lay all of it out again, on every frame of the glide.
const page2 = { hidden: true, restHidden: true };
// The hero fade (--hero-out) and the arena dimmer (--scene-dim) are set on the one element that uses each,
// not on the page root: a custom property on the root makes the browser restyle the entire page on every
// frame of the EXPLORE / back transitions, which is what made them stutter.
// Set straight as the element's own opacity / transform, not as a custom property: a custom property is inherited,
// so changing it every frame restyled every element inside the hero (the whole solar system) on every frame.
const pageVar = (name: '--hero-out' | '--scene-dim', v: string) => {
  const x = Number(v);
  if (name === '--hero-out') {
    document.querySelectorAll<HTMLElement>('.hero-band').forEach((el) => {
      el.style.opacity = String(1 - x * 0.95);
      el.style.transform = x ? `translate3d(0, ${(-7 * x).toFixed(2)}vh, 0)` : '';
    });
  } else document.querySelectorAll<HTMLElement>('.scene-dim').forEach((el) => { el.style.opacity = String(x * 0.82); });
};
// The techno-fest headline's progress (0..1), set on the few parts that use it rather than on the whole section
// (an inherited value on the section restyled all of it every frame of the glide)
const TF_P = '.tf-horizon, .tf-word, .tf-kicker, .tf-emblem';
const setTfP = (sec: HTMLElement, v: string) => {
  const o = sec as HTMLElement & { _tfp?: HTMLElement[]; _tfv?: string };
  // re-found when the section re-rendered its parts
  if (!o._tfp || !o._tfp.every((el) => el.isConnected)) { o._tfp = Array.from(sec.querySelectorAll<HTMLElement>(TF_P)); o._tfv = undefined; }
  if (o._tfv === v) return;
  o._tfv = v;
  for (const el of o._tfp) el.style.setProperty('--p', v);
};

/* Home <-> techno-fest. The techno-fest page waits just under the screen, already drawn (.page2-warm), and both pages move
   as whole layers: the graphics card runs these animations by itself, so nothing the page's own code does meanwhile can
   make them stutter (they used to be moved by script on every frame). The headline's words, line and boxes come in the
   same way. Returns a function that ends the glide; done() runs once it has landed. */
// The first time the headline is drawn the graphics card has to prepare its shadows and layers, which held the first switch
// for a moment. So it is drawn once, too faint to see, soon after the site opens and while nothing is moving.
const warmTechnoPage = () => {
  const tf = document.querySelector<HTMLElement>('.tf-sec'), page = tf?.closest<HTMLElement>('.page2-warm');
  if (!tf || !page || tfDrive.on) return;
  const at = { transform: `translate3d(0,${-tf.getBoundingClientRect().top}px,0)`, opacity: .004 };
  page.animate([at, at], { duration: 500 });
  // the parts half faded too, as they are on their way in: that is drawn differently from standing still
  tf.querySelectorAll<HTMLElement>('.tf-word, .tf-kicker, .tf-pl, .tf-horizon').forEach((el) =>
    el.animate([{ transform: 'translateX(40px)', opacity: .2 }, { transform: 'none', opacity: .9 }], { duration: 400 }));
};
const glidePages = (down: boolean, done: () => void) => {
  const tf = document.querySelector<HTMLElement>('.tf-sec'), page = tf?.closest<HTMLElement>('.page2-warm'), hero = document.querySelector<HTMLElement>('.hero-band');
  if (!tf || !page || !hero) { done(); return () => {}; }
  page.getAnimations().forEach((x) => x.cancel());
  const dist = tf.getBoundingClientRect().top;   // how far under the top of the screen it waits
  const D = touchSmall() ? 760 : 900, easing = 'cubic-bezier(.22,.7,.16,1)';
  const pages = [
    page.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(0,${-dist}px,0)` }], { duration: D, easing, fill: 'both', direction: down ? 'normal' : 'reverse' }),
    hero.animate([{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: `translate3d(0,${-dist * 1.07}px,0)`, opacity: .05 }], { duration: D, easing, fill: 'both', direction: down ? 'normal' : 'reverse' })
  ];
  const parts: Animation[] = [];
  const part = (sel: string, from: (el: HTMLElement, i: number) => Keyframe, at: number, step: number, len: number) =>
    tf.querySelectorAll<HTMLElement>(sel).forEach((el, i) => {
      const off = { opacity: 0, ...from(el, i) };
      parts.push(down
        ? el.animate([off, {}], { duration: len, delay: D * at + i * step, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })
        : el.animate([{}, off], { duration: D * .5, easing: 'ease-in', fill: 'forwards' }));
    });
  part('.tf-word', (el) => { const s = Number(getComputedStyle(el).getPropertyValue('--from')) || 1; return { transform: `translateX(${s * 30}vw)` }; }, .16, 34, 520);
  part('.tf-kicker', () => ({ transform: 'translateY(18px)' }), .5, 0, 380);
  part('.tf-pl', () => ({ transform: 'translateY(34px)' }), .52, 60, 440);
  part('.tf-horizon', () => ({}), .3, 0, 500);
  let over = false;
  const end = () => { if (over) return; over = true; window.clearTimeout(cap); done(); };
  pages[0].onfinish = end;
  const cap = window.setTimeout(end, D + 1200);   // a hidden tab pauses animations: never get stuck between the pages
  return () => { over = true; window.clearTimeout(cap); pages.forEach((x) => x.cancel()); if (!down) parts.forEach((x) => x.cancel()); };
};

export type StageState = {
  key: string | null;
  u: number;
  introId: number;     // bumps when a leader appears for the first time: play its drive-in + transform
  introKey: string;
  fromU: number;       // where that first entrance starts (off screen, on the card's side)
  standU: number;      // where it stops and transforms
  enterU: number;      // off-screen edge the current leader joins from (depends on scroll direction)
  leaveKey: string;    // leader that just lost the stage: it keeps walking until it is off screen
  leaveU: number;      // the off-screen edge it walks to
  settled: boolean;    // set by the 3D scene: the leader on stage has finished its intro and reached its mark
  snapHide: boolean;   // hide off-stage robots at once (after a header jump) instead of fading / walking them off
  // Allspark roster: every leader whose board is on screen stands beside it. u = across the floor (−1 … 1 of the
  // half-width), dy = how far the board sits from its resting place, in half-screens (negative = scrolled up).
  rows: Record<string, { u: number; dy: number }>;
};

/* ============================ MOTION ============================== */
// The four arena colours, spread across repeated UI groups (stat tiles, entry motes) so the site reads
// multi-colour: SuperNova gold, Nebula pink, BigBang violet, Orbit blue.
const QUAD = [
  { text: 'text-nebula-light',    border: 'border-nebula/50',    glow: 'shadow-[0_0_26px_rgba(224,82,156,0.22)]',  dot: '#e0529c' },
  { text: 'text-supernova-light', border: 'border-supernova/50', glow: 'shadow-[0_0_26px_rgba(245,185,66,0.22)]',  dot: '#f5b942' },
  { text: 'text-bigbang-light',   border: 'border-bigbang/50',   glow: 'shadow-[0_0_26px_rgba(168,116,255,0.22)]', dot: '#a874ff' },
  { text: 'text-orbit-light',     border: 'border-orbit/50',     glow: 'shadow-[0_0_26px_rgba(78,168,255,0.22)]',  dot: '#4ea8ff' }
];

// the loading screen's canvas scene (index.html), which the entry page takes over
type GalaxyWindow = Window & { __galaxy?: { canvas: HTMLCanvasElement; show: () => void; launch: () => void; puff: (x: number, y: number, n: number, back: number) => void } };

// Cards sit on a neutral border; their theme border and glow only light up on hover.
const onHover = (cls: string) => cls.split(' ').map((c) => `hover:${c}`).join(' ');


const MOTION_CSS = `
/* HUD boxes (HudBox): the DATES panel's look. The outer layer is the gold-to-cyan edge, the inner the panel. */
.hud-box { --hc: 14px; position: relative; padding: 1px;
  background: linear-gradient(135deg, rgba(200,215,255,.75), rgba(138,169,255,.35) 60%, rgba(200,215,255,.5));
  border-radius: 22px; overflow: hidden; }
.hud-box-lg { --hc: 18px; }
.hud-box-xl { --hc: 24px; padding: 1.5px; }
.hud-box-in { position: relative; height: 100%;
  background: linear-gradient(180deg, rgba(15,23,42,.97), rgba(3,7,18,.97));
  border-radius: calc(22px - 1px); overflow: hidden; }
.hud-lbl { display: flex; align-items: center; gap: .5rem; font-family: 'Manrope', sans-serif; font-stretch: 112%; font-weight: 800;
  text-transform: uppercase; letter-spacing: .16em; font-size: .72rem; color: #c7d7ff; text-shadow: 0 0 12px rgba(138,169,255,.45); }
.hud-dia { width: 6px; height: 6px; flex-shrink: 0; transform: rotate(45deg); background: #8aa9ff; box-shadow: 0 0 6px rgba(138,169,255,.8); }
.hud-val { font-family: var(--cz-title); font-weight: 900; line-height: 1; color: #fff; text-transform: uppercase;
  letter-spacing: .01em; word-spacing: .12em; }
/* Registration popup in the event boxes' HUD look: chamfered corners everywhere, cyan diamond labels, gold-lit picks */
.reg-hud .reg-scroll { scrollbar-width: thin; scrollbar-color: rgba(200,215,255,.6) transparent; }
.reg-hud .rounded, .reg-hud .rounded-lg, .reg-hud .rounded-xl, .reg-hud .rounded-2xl, .reg-hud .rounded-3xl {
  border-radius: 14px !important; border-radius: 20px; overflow: hidden; }
.reg-hud input, .reg-hud select, .reg-hud textarea { border-radius: 14px !important; background: #050913 !important; }
.reg-hud input:focus, .reg-hud select:focus, .reg-hud textarea:focus { border-color: rgba(200,215,255,.75) !important; }
.reg-hud .reg-lbl { display: flex; align-items: center; gap: .5rem; margin-bottom: .55rem; font-family: 'Manrope', sans-serif; font-stretch: 112%;
  font-weight: 800; text-transform: uppercase; letter-spacing: .16em; font-size: .7rem; color: #c7d7ff; text-shadow: 0 0 12px rgba(138,169,255,.45); }
.reg-hud .reg-lbl::before { content: ''; width: 6px; height: 6px; flex-shrink: 0; transform: rotate(45deg); background: #8aa9ff; box-shadow: 0 0 6px rgba(138,169,255,.8); }
/* a picked choice (pass, day, team size, event) is the site's gold key, like MY PASS and GENERATE PASS */
.reg-hud button[aria-pressed="true"] { border-color: transparent !important; box-shadow: none;
  background: linear-gradient(180deg, rgba(255,255,255,.55) 0 1px, transparent 1px), linear-gradient(180deg, #eef2fa, #c2cce3 55%, #a6b2cf) !important; }
.reg-hud button[aria-pressed="true"], .reg-hud button[aria-pressed="true"] * { color: #04050b !important; text-shadow: none !important; }
.reg-hud button[aria-pressed="true"] .hud-val { color: #04050b !important; }
.reg-hud button[aria-pressed="true"] [class*="border"] { border-color: rgba(26,18,0,.6) !important; }
.reg-hud button[aria-pressed="false"] { background: rgba(3,7,18,.85); }
.reg-hud .reg-tile { padding-top: .7rem; padding-bottom: .7rem; }
.reg-hud .reg-close { background: linear-gradient(180deg, rgba(148,163,184,.14) 0 1px, transparent 1px), #111a2c;
  border-radius: 18px; overflow: hidden; z-index: 2; }
@media (min-width: 1024px) {
  .reg-hud .hud-title { font-size: 2.6rem; }
  .reg-hud input { padding-top: .55rem !important; padding-bottom: .55rem !important; }
  .reg-hud .reg-tile { padding-top: .5rem; padding-bottom: .5rem; }
  .reg-hud .reg-tile .hud-val { font-size: 1.35rem; }
  .reg-hud .reg-tile > span:first-child { white-space: nowrap; letter-spacing: .06em; }
  .reg-hud input { padding-left: .65rem !important; padding-right: .5rem !important; }
  .reg-hud button[aria-pressed] { padding-top: .55rem; padding-bottom: .55rem; }
  .reg-hud .reg-lbl { margin-bottom: .4rem; }
  .reg-hud .hud-box-in.px-4 { padding-top: .6rem; padding-bottom: .65rem; }
  .reg-hud .hud-box-in .hud-val.text-2xl { font-size: 1.3rem; }
  .reg-hud .hud-box-in .hud-val.text-3xl { font-size: 1.6rem; }
}
/* the venue line under the time in the Time & venue box */
.hud-place { margin-top: .55rem; display: flex; align-items: center; gap: .4rem; font-size: .8rem; font-weight: 600; color: #cbd5e1; }
.hud-place svg { color: #a9c2ff; }
/* a leader page's event details wait for the transformation sequence, then fade up */
.intro-wait { visibility: hidden; opacity: 0; }
.intro-show { animation: introShow .6s ease-out both; }
@keyframes introShow { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .intro-show { animation: none; } }
.hud-sub { font-family: 'Manrope', ui-sans-serif, sans-serif; font-size: .68rem; font-weight: 700; letter-spacing: .14em;
  text-transform: uppercase; color: #d3dbec; }
.hud-title { font-family: var(--cz-title); font-weight: 900; line-height: .95; text-transform: uppercase; letter-spacing: .01em; color: #fff; }
.hud-rank { display: block; font-family: 'Manrope', sans-serif; font-stretch: 112%; font-weight: 800; font-size: .62rem; letter-spacing: .18em;
  text-transform: uppercase; color: #a9c2ff; }
.hud-num { flex-shrink: 0; min-width: 1.9rem; padding: .1rem .35rem; text-align: center; font-family: ui-monospace, monospace; font-size: .7rem; font-weight: 700;
  color: #0b0f17; background: linear-gradient(180deg, #eef2fa, #a6b2cf);
  border-radius: 11px; overflow: hidden; }
.hud-seg { display: flex; gap: 4px; }
.hud-seg span { height: 4px; flex: 1; background: rgba(51,65,85,.7); }
.hud-seg span.is-on { background: rgba(200,215,255,.8); }
.ev-modal { box-shadow: none; filter: drop-shadow(0 0 30px rgba(200,215,255,.15)); }

/* CountUp: amounts rise into place as they count (tabular figures keep the width steady) */
.cu { display: inline-block; font-variant-numeric: tabular-nums; opacity: .25; transform: translateY(.35em);
  /* gradient-text parents (gold / silver / bronze): the moving inner text carries the same gradient itself */
  background: inherit; -webkit-background-clip: text; background-clip: text;
  transition: opacity .5s ease, transform .7s cubic-bezier(.2,.8,.2,1); }
.cu.cu-on { opacity: 1; transform: none; }

/* Roster leader cards in the HUD box theme: on hover the edge takes the leader's colour */
.leader-card.hud-box:hover, .leader-card.hud-box:focus-visible { background: linear-gradient(135deg, var(--c), rgba(138,169,255,.6) 55%, var(--c)); }

/* Footer: the fest's name across the full width (sized to fit: 11 condensed characters ≈ 5.6em) */
.ft-mark { font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; text-align: center;
  line-height: .78; letter-spacing: .01em; white-space: nowrap; font-size: min(16.5vw, 13.8rem); padding-bottom: .06em; }
.ft-mark-a { background: linear-gradient(180deg, #f8fafc 0%, #cbd5e1 40%, rgba(100,116,139,.35) 78%, rgba(15,23,42,0) 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent; }
.ft-mark-b { background: linear-gradient(180deg, #e2e8f4 0%, #a6b2cf 45%, rgba(138,169,255,.35) 78%, rgba(15,23,42,0) 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent; }
/* The footer's apostrophe is an idea bulb, drawn: glass, filament and screw base. Every 5 s it flickers twice like a
   bulb catching, then lights gold with a white-hot filament, a halo and rays, holds, and switches off again. */
.ft-bulb { position: relative; display: inline-block; vertical-align: top; width: .42em; height: .62em; margin: .02em .02em 0 -.02em; isolation: isolate; }
.ft-bulb::after { content: ''; position: absolute; z-index: -1; left: 50%; top: 32%; width: 1.3em; height: 1.3em; transform: translate(-50%, -50%) scale(.4);
  border-radius: 50%; background: radial-gradient(circle, rgba(253,224,71,.5) 0%, rgba(200,215,255,.2) 38%, transparent 70%);
  opacity: 0; animation: ftHalo 5s ease-in-out infinite; animation-delay: 1.2s; pointer-events: none; }
.ft-bulb-svg { display: block; width: 100%; height: 100%; overflow: visible; }
.fb-glass { fill: #1b2333; stroke: #b8860b; stroke-width: 2; animation: fbGlass 5s ease-in-out infinite; animation-delay: 1.2s; }
.fb-fil { fill: none; stroke: #475569; stroke-width: 1.8; stroke-linejoin: round; animation: fbFil 5s ease-in-out infinite; animation-delay: 1.2s; }
.fb-base { fill: #64748b; }
.fb-rays line { stroke: #eef2fa; stroke-width: 3.2; }
.fb-rays { opacity: 0; transform-origin: 20px 18px; animation: fbRays 5s ease-in-out infinite; animation-delay: 1.2s; }
@keyframes fbGlass {
  0%, 50%, 56%, 61%, 92%, 100% { fill: #1b2333; stroke: #b8860b; filter: none; }
  53%, 59% { fill: #eef2fa; stroke: #c2cce3; filter: drop-shadow(0 0 6px rgba(253,224,71,.9)); }
  65%, 88% { fill: #eef2fa; stroke: #fef3c7; filter: drop-shadow(0 0 8px rgba(253,224,71,.95)) drop-shadow(0 0 22px rgba(200,215,255,.6)); }
}
@keyframes fbFil {
  0%, 50%, 56%, 61%, 92%, 100% { stroke: #475569; }
  53%, 59%, 65%, 88% { stroke: #ffffff; }
}
@keyframes fbRays {
  0%, 62%, 92%, 100% { opacity: 0; transform: scale(.7); }
  68%, 88% { opacity: 1; transform: scale(1); }
}
@keyframes ftHalo {
  0%, 62%, 92%, 100% { opacity: 0; transform: translate(-50%, -50%) scale(.4); }
  66%, 88% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
/* reduced motion: the bulb stays lit, no flicker */
@media (prefers-reduced-motion: reduce) {
  .ft-bulb::after, .fb-glass, .fb-fil, .fb-rays { animation: none; }
  .fb-glass { fill: #eef2fa; stroke: #fef3c7; } .fb-fil { stroke: #fff; } .fb-rays { opacity: 1; }
}


/* Chief guests: dark steel with a warm spotlight; portraits greyscale until pointed at, a scan line passing */
/* (see-through: the shared Cybertron scene, CybertronWorld, shows behind it; only its own warm spotlight stays) */
.guests-sec { background: transparent; }
.guests-glow { background: radial-gradient(50rem 26rem at 70% 38%, rgba(200,215,255,.08), transparent 70%); }
.guest-name { font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; line-height: .86;
  font-size: clamp(3.2rem, 9vw, 7.5rem); letter-spacing: .005em;
  background: linear-gradient(180deg, #fff7d6 0%, #eef2fa 35%, #a6b2cf 70%, #8aa9ff 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 22px rgba(166,178,207,.25)); }
.guest-name-locked { background: linear-gradient(180deg, #e2e8f0, #64748b); -webkit-background-clip: text; background-clip: text; filter: none; }
.guest-frame { --hc: 22px; position: relative; aspect-ratio: 3 / 4; overflow: hidden; padding: 1.5px;
  background: linear-gradient(135deg, rgba(200,215,255,.8), rgba(138,169,255,.4) 55%, rgba(200,215,255,.55));
  border-radius: 22px; overflow: hidden; isolation: isolate; }
.guest-frame::before { content: ''; position: absolute; inset: 1.5px; z-index: -1;
  background: radial-gradient(circle at 50% 35%, #1e293b, #0b1220 60%, #03050b);
  border-radius: calc(22px - 1px); overflow: hidden; }
.guest-frame-big { --hc: 30px; }
.guest-ins { position: absolute; left: 50%; top: 42%; width: 70%; transform: translate(-50%, -50%); opacity: .06; pointer-events: none; }
.guest-photo { position: absolute; inset: 1.5px; width: calc(100% - 3px); height: calc(100% - 3px); object-fit: cover; object-position: 50% 20%;
  filter: grayscale(1) contrast(1.08) brightness(.95); transition: filter .6s ease, transform .8s cubic-bezier(.2,.8,.2,1);
  clip-path: inherit; }
.guest-frame:hover .guest-photo, .guest-card:hover .guest-photo { filter: none; transform: scale(1.03); }
.guest-scan { position: absolute; left: 0; right: 0; top: 0; height: 22%; pointer-events: none;
  background: linear-gradient(180deg, transparent, rgba(138,169,255,.12) 70%, rgba(138,169,255,.45) 98%, transparent);
  animation: guestScan 5.5s linear infinite; mix-blend-mode: screen; }
@keyframes guestScan { 0% { transform: translateY(-110%); } 60%, 100% { transform: translateY(560%); } }
.guest-lock { position: absolute; left: 0; right: 0; top: 9%; display: flex; flex-direction: column; align-items: center; gap: .35rem; text-align: center; }
.guest-lock-k { font-family: 'Manrope', sans-serif; font-stretch: 112%; font-weight: 800; font-size: .7rem; letter-spacing: .3em; color: #a9c2ff;
  text-shadow: 0 0 10px rgba(138,169,255,.7); padding: .3rem .7rem; border: 1px solid rgba(138,169,255,.45); background: rgba(3,7,18,.75); }
.guest-lock-b { font-family: ui-monospace, monospace; font-size: .8rem; letter-spacing: .25em; color: rgba(200,215,255,.7); animation: guestCipher 1.2s steps(2) infinite; }
@keyframes guestCipher { 50% { opacity: .35; letter-spacing: .4em; } }
.guest-card { position: relative; transition: translate .35s cubic-bezier(.2,.8,.2,1); }
/* One row of guests: cards share the width (10-17rem each, so about six fit across a laptop), and past that the
   row slides sideways with fades and arrows at the edges. Centred while everything fits. */
.guest-rail { position: relative; }
.guest-row { display: flex; gap: 1.25rem; overflow-x: auto; scroll-snap-type: x proximity;
  scrollbar-width: none; overscroll-behavior-x: contain; padding: .5rem .25rem 1rem; margin: -.5rem -.25rem -1rem; }
.guest-row::-webkit-scrollbar { display: none; }
.guest-row > :first-child { margin-left: auto; } .guest-row > :last-child { margin-right: auto; }   /* centred while it fits */
.guest-row > .guest-card { flex: 1 1 0; min-width: 10rem; max-width: 17rem; scroll-snap-align: start; }
.guest-card-name { font-size: clamp(1.15rem, 1.7vw, 1.6rem); }
.guest-card-name-lead { background: linear-gradient(180deg, #fff7d6, #eef2fa 45%, #a6b2cf); -webkit-background-clip: text; background-clip: text; color: transparent; }
.guest-card-lead .guest-frame { background: linear-gradient(135deg, #eef2fa, #a6b2cf 50%, #eef2fa); box-shadow: 0 0 30px rgba(200,215,255,.25); }
.guest-arrow { position: absolute; top: 38%; z-index: 3; width: 2.75rem; height: 2.75rem; display: grid; place-items: center; color: #eef2fa;
  background: rgba(3,5,11,.85); border: 1px solid rgba(200,215,255,.5); transform: translateY(-50%) rotate(45deg); transition: background .2s ease; }
.guest-arrow > * { transform: rotate(-45deg); }
.guest-arrow:hover { background: rgba(200,215,255,.15); }
.guest-arrow-l { left: -.5rem; } .guest-arrow-r { right: -.5rem; }
.guest-card:hover { translate: 0 -6px; }
/* name block pinned inside the bottom of the frame, so a long or two-line name never spills out below it */
.guest-card-text { position: absolute; left: 0; right: 0; bottom: 0; padding: 0 1.25rem 1.4rem; z-index: 1; pointer-events: none; }
.guest-card .guest-frame::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(180deg, transparent 35%, rgba(3,5,11,.8) 62%, #03050b 88%); }
@media (prefers-reduced-motion: reduce) { .guest-scan, .guest-lock-b { animation: none; } .guest-photo, .guest-card { transition: none; } }

/* Sponsors: tier name huge on the left, logos on chamfered white plates on the right; a convoy of logos below */
.sponsors-sec { background: transparent; }
.sponsors-glow { background: radial-gradient(46rem 24rem at 30% 28%, rgba(138,169,255,.07), transparent 70%); }
/* compact tier cards (a small label, a number, the logo plates) */
.sp-cards { display: flex; flex-wrap: wrap; justify-content: center; gap: .75rem; }
.sp-card { --hc: 12px; position: relative; min-width: 10.5rem; padding: .75rem .9rem .85rem;
  background: linear-gradient(180deg, rgba(15,23,42,.75), rgba(3,7,18,.75)); box-shadow: inset 0 0 0 1px rgba(200,215,255,.22);
  border-radius: 22px; overflow: hidden; }
.sp-card-num { position: absolute; top: .6rem; right: .85rem; font-family: ui-monospace, monospace; font-size: .68rem; font-weight: 700; color: #475569; letter-spacing: .1em; }
.sp-card-tier { text-align: center; font-family: 'Manrope', sans-serif; font-stretch: 112%; font-weight: 800; font-size: .62rem; letter-spacing: .22em;
  text-transform: uppercase; color: #a9c2ff; text-shadow: 0 0 10px rgba(138,169,255,.35); padding: 0 1.2rem; }
.sp-card-logos { margin-top: .6rem; display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; }
.sp-card .sp-item { width: 8rem; gap: .4rem; }
.sp-card .sp-plate { --k: 9px; aspect-ratio: 16 / 9; padding: .45rem .65rem; }
.sp-card .sp-cap { font-size: .55rem; letter-spacing: .14em; }
.sp-card-open { min-width: 10.5rem; border: 0; box-shadow: inset 0 0 0 1px rgba(138,169,255,.3); }
/* phones: two cards side by side; a tier with several logos takes the full row and lays them out three across */
@media (max-width: 639px) {
  .sp-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
  .sp-card, .sp-card-open { min-width: 0; padding: .65rem .6rem .7rem; }
  .sp-card-num { top: .45rem; right: .55rem; font-size: .55rem; }
  .sp-card-tier { font-size: .52rem; letter-spacing: .14em; padding: 0 .9rem; }
  .sp-card .sp-item { width: 100%; }
  .sp-card-multi { grid-column: 1 / -1; }
  .sp-card-multi .sp-card-logos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .sp-card-open .sp-slot { font-size: 1rem !important; }
}
/* the register popup's ID badge: the insignia on a chamfered plate */
.reg-badge { --hc: 10px; width: 4rem; height: 4rem; margin: 0 auto; display: grid; place-items: center; padding: 2px;
  background: linear-gradient(135deg, #eef2fa, #a6b2cf 55%, #eef2fa);
  border-radius: 22px; overflow: hidden; }
.reg-badge > span { width: 100%; height: 100%; display: grid; place-items: center; background: radial-gradient(circle at 50% 40%, #13295c, #050913 75%);
  border-radius: calc(22px - 1px); overflow: hidden; }
.reg-badge img { width: 70%; height: auto; filter: drop-shadow(0 0 8px rgba(200,215,255,.45)); }
.sp-tier { display: grid; gap: 1.25rem; padding: 2rem 0; border-top: 1px solid rgba(51,65,85,.6); }
.sp-tier:last-child { border-bottom: 1px solid rgba(51,65,85,.6); }
@media (min-width: 1024px) { .sp-tier { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 2.5rem; align-items: center; } }
.sp-tier-num { font-family: ui-monospace, monospace; font-size: .8rem; font-weight: 700; color: #c2cce3; letter-spacing: .1em; }
.sp-tier-name { margin-top: .35rem; font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; line-height: .9;
  font-size: clamp(2.6rem, 6vw, 4.6rem); color: #f1f5f9; letter-spacing: .01em; }
.sp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 1rem; }
.sp-grid-lead { grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); }
.sp-item { display: flex; flex-direction: column; gap: .55rem; transition: translate .3s cubic-bezier(.2,.8,.2,1); }
a.sp-item:hover, .sp-item:hover { translate: 0 -4px; }
.sp-plate { --k: 12px; position: relative; display: flex; align-items: center; justify-content: center; aspect-ratio: 16 / 9; padding: 1rem 1.25rem;
  background: linear-gradient(180deg, #ffffff, #e2e8f0);
  border-radius: 22px; overflow: hidden;
  box-shadow: inset 0 -3px 0 rgba(200,215,255,.85); transition: box-shadow .3s ease, filter .3s ease; }
.sp-plate-dark { background: radial-gradient(ellipse 80% 70% at 50% 40%, #13295c 0%, #0a1838 60%, #060f26 100%); }
.sp-item:hover .sp-plate { box-shadow: inset 0 -3px 0 #eef2fa, inset 0 0 0 2px rgba(200,215,255,.7); filter: drop-shadow(0 0 14px rgba(200,215,255,.35)); }
.sp-plate img { max-width: 100%; max-height: 100%; object-fit: contain; }
.sp-grid-lead .sp-plate { aspect-ratio: 2 / 1; padding: 1.25rem 2rem; }
.sp-plate-name { font-family: var(--cz-title); font-weight: 900; font-size: 1.4rem; text-transform: uppercase; color: #0f172a; text-align: center; }
.sp-cap { font-family: ui-monospace, monospace; font-size: .68rem; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; color: #94a3b8; text-align: center; }
.sp-open { --hc: 16px; padding: 1.4rem 1.5rem; border: 1px dashed rgba(138,169,255,.4); background: rgba(15,23,42,.5);
  border-radius: 22px; overflow: hidden; }
.sp-convoy { position: relative; margin-top: 1rem; padding: 1.1rem 0; overflow: hidden;
  border-top: 1px solid rgba(200,215,255,.25); border-bottom: 1px solid rgba(200,215,255,.25); background: rgba(15,23,42,.55);
  mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
.sp-convoy-track { display: flex; gap: 1rem; width: max-content; animation: spConvoy calc(var(--n) * 3.2s) linear infinite; }
.sp-convoy:hover .sp-convoy-track { animation-play-state: paused; }
@keyframes spConvoy { to { transform: translateX(-50%); } }
.sp-convoy-item { --k: 8px; display: flex; align-items: center; justify-content: center; width: 10rem; height: 4.5rem; padding: .6rem 1rem; background: #f8fafc;
  border-radius: 22px; overflow: hidden; }
.sp-convoy-item img { max-width: 100%; max-height: 100%; object-fit: contain; }
@media (prefers-reduced-motion: reduce) { .sp-convoy-track { animation: none; } .sp-item, .sp-plate { transition: none; } }

/* ---------------------------- Phones ---------------------------- */
/* Swipe-up cue on the phone home screen */
.swipe-cue { opacity: .9; }
.swipe-cue svg { animation: swipeCue 1.6s ease-in-out infinite; }
@keyframes swipeCue { 0%, 100% { transform: rotate(-90deg) translateX(0); } 50% { transform: rotate(-90deg) translateX(5px); } }
@media (prefers-reduced-motion: reduce) { .swipe-cue svg { animation: none; } }
@media (max-width: 1023px) {
  /* Leader pages: the 3D robot stays behind the page, so the story, buttons and arena intel get a dark backdrop */
  .leader-mob-panel { margin: 0 -1rem; padding: 2.5rem 1rem 1rem;
    background: linear-gradient(180deg, rgba(3,5,11,0) 0, rgba(3,5,11,.86) 2.5rem, rgba(3,5,11,.92) 100%); }
  .leader-mob-cont { margin-top: -2rem; padding-top: 1rem; background: rgba(3,5,11,.92);
    /* runs on through the stage's bottom padding, so no strip of the 3D robot shows between this and the briefing */
    padding-bottom: 1rem; margin-bottom: -1rem; }
  .brief-sec.brief-sec { background: linear-gradient(180deg, rgba(3,5,11,.92), #03050b 12rem); }
}
@media (max-width: 767px) {
  /* Passes: a side-swipe carousel instead of four tall cards stacked */
  .pass-deck.pass-deck { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: .9rem; margin: 0 -1rem; padding: .25rem 1rem 1rem;
    scrollbar-width: none; overscroll-behavior-x: contain; }
  .pass-deck.pass-deck::-webkit-scrollbar { display: none; }
  .pass-deck.pass-deck > * { flex: 0 0 86%; scroll-snap-align: center; }
}
@media (max-width: 639px) {
  /* 16px text in form fields: iPhones zoom the page in on anything smaller */
  input:not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea { font-size: 16px !important; }
  /* Chief guests: the row swipes, a card and a half showing so the next one peeks in */
  .guest-row { margin: -.5rem -1rem -1rem; padding: .5rem 1rem 1rem; gap: .9rem; scroll-snap-type: x mandatory; scroll-padding: 0 1rem; }
  .guest-row > .guest-card { flex: 0 0 44%; min-width: 0; max-width: none; }
  .guest-arrow { display: none; }
  .guest-card-text { padding: 0 .7rem .9rem; }
  .guest-card .hud-lbl { font-size: .58rem; letter-spacing: .1em; }
  .guest-card .guest-lock-k { font-size: .5rem; letter-spacing: .16em; padding: .25rem .45rem; }
  .guest-card .guest-lock-b { font-size: .65rem; }
}

.brief-fact { flex: 1 1 8.5rem; min-width: 0; }
.brief-fact-wide { flex-basis: 13rem; }

/* Leader page: arena intel (right of the robot): reactor dial + event plates, no box around it */
.intel { position: relative; padding: 1rem 0; }
.intel-dial { position: relative; width: min(15rem, 70vw); aspect-ratio: 1; margin: .9rem auto 0; }
.intel-dial::before { content: ''; position: absolute; inset: 14%; border-radius: 50%;
  background: radial-gradient(circle, rgba(15,23,42,.92) 0 58%, rgba(15,23,42,.55) 70%, transparent 72%); }
.intel-dial::after { content: ''; position: absolute; inset: -6%; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(200,215,255,.10), transparent 65%); }
.intel-dial > div { z-index: 1; }
.intel-ticks { transform-origin: 110px 110px; animation: intelSpin 60s linear infinite; }
.intel-inner { transform-origin: 110px 110px; animation: intelSpin 30s linear infinite reverse; }
@keyframes intelSpin { to { transform: rotate(360deg); } }
.intel-arc { opacity: .3; transition: opacity .25s ease, stroke-width .25s ease, filter .25s ease; }
.intel-arc.is-lit { opacity: 1; filter: drop-shadow(0 0 6px var(--ac)); }
.intel-core { font-family: var(--cz-title); font-weight: 900; line-height: 1; color: #fff; font-size: 2.6rem; margin: .2rem 0 .25rem;
  text-shadow: 0 0 18px rgba(200,215,255,.35); }
.intel-core-sm { font-family: var(--cz-title); font-weight: 900; line-height: 1; color: #fff; font-size: 2.1rem; margin: .2rem 0 .25rem; }
.intel-day-h { display: flex; align-items: center; gap: .5rem; font-family: 'Manrope', sans-serif; font-stretch: 112%; font-weight: 800; font-size: .66rem;
  letter-spacing: .18em; text-transform: uppercase; color: var(--ac); }
.intel-day-h i { width: 14px; height: 3px; background: var(--ac); box-shadow: 0 0 6px var(--ac); }
.intel-plate { position: relative; width: 100%; display: flex; align-items: center; gap: .6rem; padding: .62rem .8rem .62rem 1rem; text-align: left;
  background: linear-gradient(90deg, rgba(15,23,42,.92), rgba(15,23,42,.6)); border: 1px solid rgba(51,65,85,.8);
  border-radius: 22px; overflow: hidden;
  transition: translate .2s ease, border-color .2s ease, background .2s ease; }
.intel-plate::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--ac); box-shadow: 0 0 8px var(--ac); }
.intel-plate-name { flex: 1; min-width: 0; font-family: var(--cz-title); font-weight: 800; text-transform: uppercase;
  font-size: 1.05rem; line-height: 1.1; color: #e2e8f0; transition: color .2s ease; }
.intel-plate-go { color: #64748b; transition: color .2s ease, translate .2s ease; }
.intel-plate:hover, .intel-plate.is-hot, .intel-plate:focus-visible { translate: -4px 0; border-color: color-mix(in srgb, var(--ac) 60%, transparent);
  background: linear-gradient(90deg, color-mix(in srgb, var(--ac) 14%, #0f172a), rgba(15,23,42,.75)); }
.intel-plate:hover .intel-plate-name, .intel-plate.is-hot .intel-plate-name { color: #fff; }
.intel-plate:hover .intel-plate-go, .intel-plate.is-hot .intel-plate-go { color: var(--ac); translate: 3px 0; }
@media (prefers-reduced-motion: reduce) { .intel-ticks, .intel-inner { animation: none; } .intel-plate, .intel-arc { transition: none; } }

/* Leader page: the briefing scrolls up over the arena on a dark backdrop; tabs pick the event */
.brief-sec { background: linear-gradient(180deg, rgba(3,5,11,0) 0, rgba(3,5,11,.88) 7rem, #03050b 16rem); }
.brief-hint { opacity: .85; transition: opacity .2s ease; }
.brief-hint:hover { opacity: 1; }
.brief-hint svg { animation: briefHint 1.6s ease-in-out infinite; }
@keyframes briefHint { 0%, 100% { transform: rotate(90deg) translateX(-2px); } 50% { transform: rotate(90deg) translateX(4px); } }
.brief-tab { cursor: pointer; transition: translate .25s ease, filter .25s ease; opacity: .78; }
.brief-tab:hover { translate: 0 -3px; opacity: 1; }
.brief-tab.is-on { opacity: 1; background: linear-gradient(135deg, var(--c), rgba(138,169,255,.6) 55%, var(--c)); }
.brief-tab.is-on .hud-box-in { background: linear-gradient(180deg, color-mix(in srgb, var(--c) 16%, #0f172a), rgba(3,7,18,.97)); }
.brief-tab-title { font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; font-size: 1.15rem; line-height: 1.05; color: #e2e8f0; }
.brief-tab.is-on .brief-tab-title { color: #fff; }
.brief-card { animation: briefIn .45s cubic-bezier(.2,.8,.2,1) both; }
@keyframes briefIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .brief-hint svg, .brief-card { animation: none; } .brief-tab { transition: none; } }

@keyframes heroIn { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: none; } }
.hero-in { animation: heroIn .8s cubic-bezier(.2,.8,.2,1) both; }
@keyframes hudIn {
  0% { opacity: 0; transform: translateY(16px) scale(.97); }
  12% { opacity: 1; transform: none; }
  85% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(-8px); }
}
.hud-in { animation: hudIn 4.4s ease both; }
@keyframes hudBar { from { width: 0%; } to { width: 100%; } }
.hud-bar { animation: hudBar 3.5s cubic-bezier(.4,0,.2,1) both; }
@keyframes hudFlash { 0%, 76% { opacity: 0; } 80% { opacity: 1; } 100% { opacity: 0; } }
.hud-flash { animation: hudFlash 4.4s ease-out both; }

/* On landscape screens these panels live in the 3D scene as floor stands instead. */
@media (min-width: 768px) and (min-aspect-ratio: 6/5) { .hud-flat { display: none !important; } }
.kpr-bold { filter: drop-shadow(0 2px 3px rgba(0,0,0,0.9)) drop-shadow(0 0 16px rgba(2,6,23,0.85)); }

/* HUD panels slide/fade in and a thin scan-line travels down them. */
@keyframes hudPanelIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
.hud-panel-in { animation: hudPanelIn .7s cubic-bezier(.2,.8,.2,1) both; }
@keyframes hudScan { 0% { transform: translateY(-100%); opacity: 0; } 12% { opacity: .8; } 88% { opacity: .8; } 100% { transform: translateY(1100%); opacity: 0; } }
.hud-scan { animation: hudScan 4.5s linear infinite; }

/* ---------- Entry screen: midnight stage, perspective grid, light beams, motes ---------- */
.gate-bg {
  background:
    radial-gradient(ellipse 60% 48% at 50% 40%, rgba(37,99,235,.22), transparent 70%),
    radial-gradient(ellipse 90% 60% at 50% 105%, rgba(200,215,255,.08), transparent 62%),
    linear-gradient(180deg, #01030a 0%, #040a1c 52%, #01030a 100%);
}
.gate-grid {
  position: absolute; left: -40%; right: -40%; bottom: 0; height: 46%; overflow: hidden;
  transform: perspective(480px) rotateX(64deg); transform-origin: 50% 100%;
  -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,.55) 45%, transparent 92%);
          mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,.55) 45%, transparent 92%);
}
.gate-grid::before {
  content: ''; position: absolute; left: 0; right: 0; top: -72px; bottom: 0;
  background-image:
    linear-gradient(rgba(96,165,250,.20) 1px, transparent 1px),
    linear-gradient(90deg, rgba(96,165,250,.20) 1px, transparent 1px);
  background-size: 72px 72px;
  animation: gateGrid 7s linear infinite; will-change: transform;
}
@keyframes gateGrid { to { transform: translateY(72px); } }
.gate-beam {
  position: absolute; top: -25%; width: 34vw; height: 130%;
  background: linear-gradient(180deg, rgba(147,197,253,.13), rgba(147,197,253,0) 72%);
  transform-origin: 50% 0; animation: gateBeam 11s ease-in-out infinite alternate;
}
@keyframes gateBeam { from { transform: rotate(var(--r0)); } to { transform: rotate(var(--r1)); } }
.gate-mote {
  position: absolute; bottom: -12px; border-radius: 9999px;
  animation: gateMote linear infinite; will-change: transform, opacity;
}
@keyframes gateMote {
  0% { transform: translateY(0); opacity: 0; }
  12% { opacity: .9; }
  80% { opacity: .5; }
  100% { transform: translateY(-78vh); opacity: 0; }
}

/* Emblem: cool rim halo, slow HUD rings and a metallic light sweep masked to the logo. */
.gate-halo { background: radial-gradient(circle, rgba(96,165,250,.30) 0%, rgba(30,64,175,.12) 42%, transparent 68%); }
.gate-ring { animation: gateSpin 40s linear infinite; }
.gate-ring-rev { animation: gateSpin 60s linear infinite reverse; }
@keyframes gateSpin { to { transform: rotate(360deg); } }
.gate-logo {
  filter: drop-shadow(0 0 1px rgba(226,232,240,.55)) drop-shadow(0 0 14px rgba(148,197,255,.25)) drop-shadow(0 22px 30px rgba(0,0,0,.85)) brightness(1.12) contrast(1.08);
}
.gate-sheen {
  overflow: hidden;
  -webkit-mask: url(${BASE}assets/cosmos-mark.webp) center / contain no-repeat;
          mask: url(${BASE}assets/cosmos-mark.webp) center / contain no-repeat;
}
/* The light band slides with transform (compositor only) instead of repainting background-position. */
.gate-sheen::before {
  content: ''; position: absolute; top: 0; bottom: 0; left: -100%; width: 100%;
  background: linear-gradient(105deg, transparent 20%, rgba(255,255,255,.62) 50%, transparent 80%);
  animation: gateSheen 6s ease-in-out 1s infinite; will-change: transform;
}
@keyframes gateSheen { 0% { transform: translateX(0); } 28%, 100% { transform: translateX(200%); } }

/* Brand type: brushed-silver COSMOS, Transformers-yellow '27 (shared with the home hero). */
.metal-text {
  background: linear-gradient(180deg, #ffffff 0%, #eef2f7 38%, #9aa6b8 52%, #e2e8f0 70%, #ffffff 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0,0,0,.55)) drop-shadow(0 0 22px rgba(148,197,255,.18));
}
/* '27 in the section titles' gold-to-orange (the same gradient as KEY DATES, CONTACT THE ORGANISERS ...) */
.yr-text {
  background: linear-gradient(180deg, #e2e8f4 0%, #a6b2cf 55%, #8591b2 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0,0,0,.55)) drop-shadow(0 0 20px rgba(166,178,207,.3)); }
.gold-text {
  background: linear-gradient(180deg, #fff8c4 0%, #eef2fa 34%, #c2cce3 56%, #a6b2cf 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0,0,0,.55)) drop-shadow(0 0 20px rgba(200,215,255,.35));
}

/* ENTER = the insignia itself: lifts and brightens on hover, clear focus ring. */
.gate-emblem { transition: transform .25s ease, filter .25s ease; border-radius: 9999px; }
.gate-emblem:hover { transform: scale(1.06); filter: brightness(1.15); }
.gate-emblem:active { transform: scale(.97); }
.gate-emblem:focus-visible { outline: 3px solid #e0f2fe; outline-offset: 10px; }
.gate-emblem:hover .gate-halo { opacity: 1; }
.gate-halo { opacity: .8; transition: opacity .25s ease; }

/* Staggered reveal of the entry content. */
@keyframes gateRise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
.gate-rise { animation: gateRise .8s cubic-bezier(.2,.8,.2,1) both; }
@keyframes emblemIn { from { opacity: 0; transform: scale(.9); filter: brightness(1.5) blur(4px); } to { opacity: 1; transform: none; filter: none; } }
.emblem-in { animation: emblemIn .6s cubic-bezier(.2,.8,.2,1) both; }
/* Hold every reveal at its first frame until the insignia is decoded, so logo and title start together. */
.gate-hold .gate-rise, .gate-hold .emblem-in { animation-play-state: paused; }

/* ENTER sequence (~2.3s, transform + opacity only so it stays on the compositor):
   text fades; the insignia flies to centre and grows broad; it dissolves into a large
   COSMOS'27 title; the title swells and fades as the backdrop opens onto the site. */
.gate-leave { pointer-events: none; }
@keyframes gateFadeOut { to { opacity: 0; transform: translateY(-10px); } }
.gate-leave .gate-fade { animation: gateFadeOut .3s ease forwards !important; }
@keyframes gateFadeQuick { to { opacity: 0; } }
/* the insignia + its rings just fade out — the COSMOS'27 title is the hero of the transition */
.gate-leave .gate-emblem, .gate-leave .gate-halo, .gate-leave .gate-ring, .gate-leave .gate-ring-rev, .gate-leave .gate-sheen {
  animation: gateFadeQuick .3s ease forwards !important;
}
/* COSMOS'27 flies in and lands on the home hero title (driven by JS FLIP in enterSite). */
.gate-title-burst .opt-word { will-change: transform, opacity; }
@keyframes gateBgOut { to { opacity: 0; } }
/* backdrop holds dark through the short title beat, then fades as the title flies to its slot */
.gate-leave .gate-stage { animation: gateBgOut .9s ease .5s forwards; }
/* Hero fades in by opacity only (no scale) so its title holds still for the landing. */
@keyframes sceneIn { from { opacity: 0; } to { opacity: 1; } }
.scene-in { animation: sceneIn .7s ease .1s both; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.fade-in { animation: fadeIn .7s ease .25s both; }

/* ---------- Prize-pool section (transparent: the 3D robot scene shows through) ---------- */
.prize-sec { background: #03050b; }
/* Prize vault backdrop */
/* "Choose your leader" label */
.lead-label { font-family: 'Manrope', sans-serif; font-weight: 800; font-stretch: 125%; text-transform: uppercase; letter-spacing: .32em;
  background: linear-gradient(90deg, #e2e8f4, #c2cce3 50%, #a6b2cf); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 10px rgba(200,215,255,.35)); }
.lead-hatch-r { transform: scaleX(-1); }
/* My Pass sits on the live arena: a soft dark pool behind its heading, and the label on a dark chamfered plate */
.mp-head::before { content: ''; position: absolute; inset: -2.5rem -3rem; z-index: -1; pointer-events: none;
  background: radial-gradient(ellipse 60% 62% at 50% 50%, rgba(3,5,11,.82), rgba(3,5,11,.55) 55%, transparent 78%); }
.mp-plate { padding: .55rem 1.1rem; background: rgba(3,5,11,.88); box-shadow: inset 0 0 0 1px rgba(200,215,255,.28);
  -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  border-radius: 22px; overflow: hidden; }
/* header navigation: Bai Jamjuree, semibold and lightly spaced */
.nav-type { font-family: 'Manrope', sans-serif; font-weight: 600; }
/* section number in front of a section's label (01 · THE LEADERS) */
.sec-n { margin-right: .9em; padding-right: .9em; border-right: 1px solid rgba(200,215,255,.45); }
/* section titles: the fest's condensed gold type, the same on every section (the timeline's .tl-big is its larger sibling) */
.sec-title { margin-top: .55rem; font-family: var(--cz-title); font-weight: 900; text-transform: uppercase;
  font-size: clamp(2.5rem, 6.4vw, 4.6rem); line-height: .92; letter-spacing: .01em;
  background: linear-gradient(180deg, #e2e8f4 0%, #a6b2cf 55%, #8591b2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }

/* Hazard-tape ticker under the techno-fest headline: the key facts scroll by on a slanted gold-and-black tape */
/* The strip the tape lies in: tall enough for the slant at any screen width (no part of the tape is ever covered or
   cut), clipped only at the screen's left and right edges, above the sections around it. */
.tape-wrap { position: relative; z-index: 20; overflow: hidden; padding: 2.25rem 0; margin: -.5rem 0;
  background: #03050b; }   /* the same dark as the sections either side: the 3D arena never shows through */
.tape { position: relative; width: 104%; margin-left: -2%; transform: rotate(-1.1deg); overflow: hidden;
  background: linear-gradient(180deg, #eef2fa, #c2cce3 55%, #a6b2cf); box-shadow: 0 10px 30px -10px rgba(200,215,255,.45);
  border-top: 5px solid transparent; border-bottom: 5px solid transparent;
  border-image: repeating-linear-gradient(-45deg, #0b0f17 0 10px, #c2cce3 10px 20px) 5; }
.tape-run { display: flex; width: max-content; animation: tapeRun 38s linear infinite; will-change: transform; }
.tape-run span { display: inline-flex; align-items: center; gap: 1.1rem; padding: .7rem 0 .65rem 1.1rem; white-space: nowrap;
  font-family: var(--cz-title); font-weight: 900; font-size: clamp(1rem, 1.6vw, 1.35rem); letter-spacing: .06em;
  text-transform: uppercase; color: #0b0f17; }
.tape-run span::after { content: ''; width: .55rem; height: .55rem; background: #0b0f17; transform: rotate(45deg); }
@keyframes tapeRun { to { transform: translateX(-50%); } }
@media (prefers-reduced-motion: reduce) { .tape-run { animation: none; } }

/* How to join: four numbered steps */
.join-step { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1.1rem; align-items: start; padding: 1.1rem 0; }
.join-step + .join-step { border-top: 1px solid rgba(51,65,85,.6); }
.join-n { font-family: var(--cz-title); font-weight: 900; font-size: 2.6rem; line-height: .85;
  background: linear-gradient(180deg, #eef2fa 0%, #c2cce3 45%, #8aa9ff 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.join-t { font-family: var(--cz-title); font-weight: 800; font-size: 1.2rem; color: #f8fafc; }
.join-d { margin-top: .25rem; color: #94a3b8; font-size: .92rem; line-height: 1.6; }
/* Leader cards: lift, light sweep and corner brackets on hover (transform / opacity only) */
.leader-card { transition: transform .4s cubic-bezier(.2,.8,.2,1), border-color .3s ease, box-shadow .3s ease; }
.leader-card:hover { transform: translateY(-6px) scale(1.012); }
.lc-sweep { position: absolute; inset: 0; overflow: hidden; pointer-events: none; border-radius: inherit; }
.lc-sweep::before { content: ''; position: absolute; top: -10%; bottom: -10%; left: 0; width: 35%;
  background: linear-gradient(100deg, transparent, color-mix(in srgb, var(--c) 22%, transparent), rgba(255,255,255,.10), transparent);
  transform: translateX(-130%) skewX(-18deg); transition: transform .9s cubic-bezier(.3,.7,.2,1); }
.leader-card:hover .lc-sweep::before { transform: translateX(330%) skewX(-18deg); }
.lc-corner { position: absolute; width: 26px; height: 26px; pointer-events: none; border-color: var(--c); opacity: 0;
  transition: opacity .3s ease, transform .35s cubic-bezier(.2,.8,.2,1); }
.lc-tl { top: 12px; left: 12px; border-top: 2px solid; border-left: 2px solid; border-color: var(--c); transform: translate(8px, 8px); }
.lc-tr { top: 12px; right: 12px; border-top: 2px solid; border-right: 2px solid; border-color: var(--c); transform: translate(-8px, 8px); }
.lc-bl { bottom: 12px; left: 12px; border-bottom: 2px solid; border-left: 2px solid; border-color: var(--c); transform: translate(8px, -8px); }
.lc-br { bottom: 12px; right: 12px; border-bottom: 2px solid; border-right: 2px solid; border-color: var(--c); transform: translate(-8px, -8px); }
.leader-card:hover .lc-corner { opacity: 1; transform: none; }
.lc-num { display: inline-block; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
.leader-card:hover .lc-num { transform: translateY(-3px) scale(1.15); }
@media (prefers-reduced-motion: reduce) { .leader-card, .lc-sweep::before, .lc-corner, .lc-num { transition: none; } }

/* Pass deck: Cybertronian access keys. Laptops+: one overlapping row, the active key rises out
   of the deck while the rest sit tilted back and dimmed. Below lg: a plain grid. */
.cert-plate { padding: 1px; border-radius: 28px; overflow: hidden;
  background: linear-gradient(160deg, rgba(255,211,90,.75), rgba(255,255,255,.10) 38%, rgba(255,255,255,.06) 62%, rgba(168,116,255,.6));
  box-shadow: 0 30px 80px -30px rgba(168,116,255,.35); transform-origin: 50% 50%; animation: certUnfold .55s cubic-bezier(.65,0,.25,1) both; }
.cert-plate-in { border-radius: 27px; overflow: hidden;
  background: radial-gradient(ellipse 70% 55% at 50% 0%, rgba(255,211,90,.07), transparent 70%), linear-gradient(180deg, rgba(14,14,34,.95), rgba(6,7,18,.97)); }
.cert-plate-in::before { content: ''; position: absolute; inset: 18px; border-radius: 18px; border: 1px solid rgba(255,255,255,.08); pointer-events: none; }
/* Entry: the sheet drifts up out of the dark and settles (transform / opacity only) */
/* Entry (the original opening): a bright line opens out sideways from the centre, then the sheet opens up and down
   (transform / opacity only) */
@keyframes certUnfold { 0% { transform: scale(.02, .006); opacity: 0; } 12% { opacity: 1; } 48% { transform: scale(1, .006); } 100% { transform: scale(1, 1); } }
.cert-in { animation: certIn .6s cubic-bezier(.2,.8,.2,1) both; }
@keyframes certIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
/* a few stars spark once around the edge as it arrives */
.cert-spark { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; background: #fff6cf; opacity: 0; pointer-events: none; z-index: 2;
  clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%); filter: drop-shadow(0 0 6px #ffd35a);
  animation: certSpark .9s cubic-bezier(.34,1.56,.64,1) .7s both; }
@keyframes certSpark { 0% { opacity: 0; transform: scale(0) rotate(-45deg); } 50% { opacity: 1; transform: scale(1.1) rotate(10deg); } 100% { opacity: 0; transform: scale(.3) rotate(45deg); } }
@media (prefers-reduced-motion: reduce) { .cert-plate, .cert-in { animation: none; } .cert-spark { display: none; } }
.pass-deck { position: relative; display: grid; grid-template-columns: 1fr; grid-auto-rows: 1fr; gap: 1.25rem; }   /* every pass the same height */
/* Each pass hangs on a lanyard (in its colour) with a steel clip; on phones / tablets from its own short bar */
.pass-slot { --c: #c2cce3; --strap: 3rem; position: relative; min-width: 0; display: flex; flex-direction: column; padding-top: var(--strap); }
.pass-slot > .pass-card { flex: 1; }
.pass-slot::before { content: ''; position: absolute; top: 0; left: 18%; right: 18%; height: 9px; border-radius: 5px;
  background: linear-gradient(180deg, #cbd5e1, #64748b 45%, #1e293b); box-shadow: 0 3px 8px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.5); }
.pass-strap { position: absolute; z-index: 1; top: 2px; left: 50%; width: 16px; height: calc(var(--strap) + 4px); transform: translateX(-50%);
  background: repeating-linear-gradient(180deg, var(--c) 0 6px, color-mix(in srgb, var(--c) 55%, #000) 6px 8px);
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 12px), 50% 100%, 0 calc(100% - 12px)); box-shadow: 0 0 10px color-mix(in srgb, var(--c) 40%, transparent); }
.pass-strap b { position: absolute; left: 50%; bottom: 10px; width: 22px; height: 12px; transform: translateX(-50%); border-radius: 3px;
  background: linear-gradient(180deg, #f1f5f9, #94a3b8 60%, #475569); box-shadow: 0 1px 3px rgba(0,0,0,.6); }
.pass-rail { display: none; }
@media (min-width: 768px) { .pass-deck { grid-template-columns: 1fr 1fr; } }
/* the pass colour (--c) is set on its hanger (.pass-slot) and inherited by the card and the strap */
.pass-card { position: relative; min-width: 0; cursor: pointer; padding: 1px;
  background: linear-gradient(160deg, var(--c), color-mix(in srgb, var(--c) 18%, transparent) 45%, color-mix(in srgb, var(--c) 45%, transparent));
  border-radius: 22px; overflow: hidden;
  transition: transform .45s cubic-bezier(.2,.8,.2,1), filter .35s ease; }
.pass-in { position: relative; height: 100%; display: flex; flex-direction: column; overflow: hidden;
  background: linear-gradient(180deg, rgba(13,19,34,.97), rgba(3,7,16,.98));
  border-radius: 22px; overflow: hidden; }
.pass-in::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse 70% 50% at 85% 100%, color-mix(in srgb, var(--c) 16%, transparent), transparent 70%); }
.pass-head { display: flex; align-items: center; gap: .75rem; padding: .9rem 1.4rem; overflow: hidden;
  background: linear-gradient(90deg, color-mix(in srgb, var(--c) 16%, transparent), transparent 70%);
  border-bottom: 1px solid color-mix(in srgb, var(--c) 30%, transparent); }
.pass-hatch { width: 54px; height: 11px; flex-shrink: 0;
  background: repeating-linear-gradient(115deg, var(--c) 0 3px, transparent 3px 7px); opacity: .9; }
.pass-num { position: absolute; right: 1.1rem; bottom: .2rem; font-size: 6.5rem; line-height: 1; font-weight: 900;
  /* a soft filled fade, not an outline: outlining this variable font draws its overlapping shapes (a stray box on the 4) */
  background: linear-gradient(180deg, color-mix(in srgb, var(--c) 34%, transparent), color-mix(in srgb, var(--c) 4%, transparent) 85%);
  -webkit-background-clip: text; background-clip: text; color: transparent; letter-spacing: -.04em; pointer-events: none; }
.pass-book { position: relative; z-index: 1; }
.pass-card:hover .pass-book { text-decoration: underline; text-underline-offset: 5px; }
@media (min-width: 1024px) {
  .pass-deck { display: flex; justify-content: center; align-items: stretch; perspective: 1400px; padding: 1.75rem 0; }
  /* one long bar across the rack, held up by two rods; every pass hangs from it on a longer strap */
  .pass-rail { display: block; position: absolute; z-index: 30; left: 6%; right: 6%; top: 1.75rem; height: 14px; border-radius: 7px; pointer-events: none;
    background: linear-gradient(180deg, #e2e8f0, #94a3b8 35%, #334155 70%, #1e293b); box-shadow: 0 6px 18px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.6); }
  .pass-rail::before, .pass-rail::after { content: ''; position: absolute; top: 2px; width: 22px; height: 10px; border-radius: 5px;
    background: linear-gradient(180deg, #f1f4fa, #a3adc2 45%, #4b5568 80%, #2a3242); box-shadow: inset 0 1px 0 rgba(255,255,255,.7), 0 0 0 1px rgba(15,20,32,.6); }
  .pass-rail::before { left: -4px; } .pass-rail::after { right: -4px; }
  .pass-rail i { position: absolute; bottom: 100%; width: 6px; height: 12rem;
    background: linear-gradient(0deg, #64748b, rgba(100,116,139,0)); }
  .pass-rail i:first-child { left: 7%; } .pass-rail i:last-child { right: 7%; }
  .pass-slot { --strap: 4.25rem; flex: 0 0 min(25.5rem, 33vw); filter: brightness(.62) saturate(.8);
    transform: rotateY(-9deg) scale(.93); transform-origin: 50% 0;
    transition: transform .45s cubic-bezier(.2,.8,.2,1), filter .35s ease; }
  .pass-slot::before { display: none; }
  .pass-strap { top: 6px; height: calc(var(--strap) - 2px); }   /* starts inside the bar: nothing shows above it */
  .pass-slot + .pass-slot { margin-left: -9.5rem; }
  .pass-slot.pass-on { filter: none; transform: translateY(-6px) rotateY(0) scale(1.03); }
  .pass-slot.pass-on ~ .pass-slot { transform: rotateY(9deg) scale(.93); }
  .pass-deck.is-rest .pass-slot { filter: none; transform: none; }
}
@media (prefers-reduced-motion: reduce) { .pass-card, .pass-slot { transition: none; } }
.pv-vault-wrap { -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 8rem, #000 15rem, transparent 25rem); mask-image: linear-gradient(180deg, transparent 0, #000 8rem, #000 15rem, transparent 25rem); }
@media (min-width: 640px) { .pv-vault-wrap { -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 9rem, #000 18rem, transparent 29rem); mask-image: linear-gradient(180deg, transparent 0, #000 9rem, #000 18rem, transparent 29rem); } }
.pv-vault { transform: translate(-50%, -50%); animation: pvTurn 90s linear infinite; will-change: transform; }
.pv-vault-in { animation-duration: 60s; animation-direction: reverse; }
@keyframes pvTurn { from { transform: translate(-50%, -50%) rotate(0deg); } to { transform: translate(-50%, -50%) rotate(360deg); } }
.pv-beam { background: linear-gradient(0deg, rgba(200,215,255,.16), rgba(200,215,255,.04) 55%, transparent);
  clip-path: polygon(38% 0, 62% 0, 100% 100%, 0 100%); }
.pv-beam-r { background: linear-gradient(0deg, rgba(138,169,255,.14), rgba(138,169,255,.03) 55%, transparent); }
/* the two light beams sweep slowly to and fro from their source at the top (transform only) */
.pv-beam { transform-origin: 50% 0; animation: pvSweep 7s ease-in-out infinite alternate; will-change: transform; }
.pv-beam-r { animation-name: pvSweepR; animation-duration: 8.5s; }
@keyframes pvSweep { from { transform: rotate(9deg); } to { transform: rotate(-12deg); } }
@keyframes pvSweepR { from { transform: rotate(-9deg); } to { transform: rotate(12deg); } }
@media (prefers-reduced-motion: reduce) { .pv-beam { animation: none; } }
.pv-floor { background:
    linear-gradient(0deg, rgba(200,215,255,.10), transparent 70%),
    repeating-linear-gradient(90deg, rgba(200,215,255,.10) 0 1px, transparent 1px 70px),
    repeating-linear-gradient(0deg, rgba(200,215,255,.08) 0 1px, transparent 1px 42px);
  transform: perspective(500px) rotateX(58deg); transform-origin: bottom center;
  -webkit-mask-image: linear-gradient(0deg, #000 30%, transparent); mask-image: linear-gradient(0deg, #000 30%, transparent); }
.tf-hex-fade { -webkit-mask-image: linear-gradient(180deg, #000 60%, transparent); mask-image: linear-gradient(180deg, #000 60%, transparent); }
/* Energon conduit: a thin gold line with two bright pulses travelling down it (transform-only) */
.pv-conduit { width: 2px; transform: translateX(-50%); overflow: hidden;
  background: linear-gradient(180deg, rgba(200,215,255,.05), rgba(200,215,255,.55) 50%, rgba(200,215,255,.05)); box-shadow: 0 0 12px rgba(200,215,255,.35); }
.pv-conduit i { position: absolute; left: -2px; width: 6px; height: 34px; top: -34px; border-radius: 6px;
  background: linear-gradient(180deg, transparent, #fff6b8, #c2cce3, transparent); filter: drop-shadow(0 0 6px rgba(200,215,255,.9));
  animation: pvPulse 1.6s cubic-bezier(.5,0,.5,1) infinite; will-change: transform; }
.pv-conduit i + i { animation-delay: .8s; }
@keyframes pvPulse { from { transform: translateY(0); } to { transform: translateY(calc(6rem + 68px)); } }
.pv-glyphs {
  -webkit-mask-image: linear-gradient(180deg, transparent, #000 22rem); mask-image: linear-gradient(180deg, transparent, #000 22rem);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120' fill='none' stroke='%23facc15' stroke-width='1.2'%3E%3Cpath d='M10 10h18v8H18v10M50 12h20M60 12v16M90 10l10 10-10 10M14 60h14l6 6v12M54 56h12v12H54zM92 60h16M100 52v16M12 100h10l8-8M52 96v14h16M90 100h20v10'/%3E%3C/svg%3E");
  background-size: 120px 120px; }
/* Prize figures: gold winner, silver, bronze */
.pz-gold { background: linear-gradient(180deg, #fff6b8 0%, #eef2fa 35%, #c2cce3 60%, #8591b2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.pz-silver { background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 45%, #94a3b8 70%, #cbd5e1 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.pz-bronze { background: linear-gradient(180deg, #ffe4c7 0%, #f0a868 40%, #c2702e 70%, #8a4b1c 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.prize-glow { background: radial-gradient(circle, rgba(200,215,255,.28) 0%, rgba(217,154,28,.1) 45%, transparent 70%); animation: prizeGlow 5s ease-in-out infinite; }
@keyframes prizeGlow { 0%,100% { opacity: .65; } 50% { opacity: 1; } }
.prize-mote { background: #e2e8f4; box-shadow: 0 0 8px rgba(200,215,255,.9); opacity: 0; }
.prize-in .prize-mote { animation: prizeMote linear infinite; }
@keyframes prizeMote { 0% { transform: translateY(14px); opacity: 0; } 15% { opacity: .85; } 80% { opacity: .5; } 100% { transform: translateY(-60px); opacity: 0; } }
.prize-trophy { perspective: 850px; filter: drop-shadow(0 14px 26px rgba(0,0,0,.6)) drop-shadow(0 0 22px rgba(200,215,255,.3)); }
.tr-3d { transform-style: preserve-3d; }
/* idle after the transformation: gentle float + a slow mechanical 3D twist */
.prize-in .tr-3d { animation: trLock .2s ease-out .58s both, trophyFloat 5s ease-in-out .95s infinite, trophyTwist 7s ease-in-out 1.1s infinite; }
@keyframes trophyFloat { 0%,100% { transform: translateY(0) rotateY(0); } 50% { transform: translateY(-9px) rotateY(0); } }
@keyframes trophyTwist { 0%,100% { transform: rotateY(-13deg); } 50% { transform: rotateY(13deg); } }
@keyframes trLock { 0% { transform: scale(1); } 35% { transform: scale(1.06) translateY(-3px); } 70% { transform: scale(.98); } 100% { transform: none; } }
/* Transformation, Autobot style (about 0.7 s): the base unfolds out of a compact block, the stem extends, the cup turns up from
   upside down and lands on it, the handles swing out, everything locks with a burst of sparks, the star spins in */
.tr-cup, .tr-hL, .tr-hR, .tr-base, .tr-stem, .tr-star, .tr-sparks { opacity: 0; transform-box: fill-box; transform-origin: center; }
.tr-base { transform-origin: 50% 0%; }
.tr-stem { transform-origin: 50% 100%; }
.tr-cup  { transform-origin: 50% 100%; }
.tr-hL   { transform-origin: 100% 15%; }
.tr-hR   { transform-origin: 0% 15%; }
.tr-sparks { transform-origin: 50% 50%; }
.prize-in .tr-base  { animation: trBase  .2s cubic-bezier(.3,1.4,.4,1) 0s both; }
.prize-in .tr-stem  { animation: trStem  .14s cubic-bezier(.3,1.3,.4,1) .14s both; }
.prize-in .tr-cup   { animation: trCup   .25s cubic-bezier(.3,1.25,.4,1) .22s both; }
.prize-in .tr-hL    { animation: trHL    .18s cubic-bezier(.3,1.5,.4,1) .42s both; }
.prize-in .tr-hR    { animation: trHR    .18s cubic-bezier(.3,1.5,.4,1) .42s both; }
.prize-in .tr-sparks{ animation: trSparks .35s ease-out .58s both; }
.prize-in .tr-star  { animation: trStar  .25s cubic-bezier(.2,1.7,.35,1) .6s both; }
@keyframes trBase  { 0% { opacity: 0; transform: translateY(-26px) scale(.35, .25); } 40% { opacity: 1; } 100% { opacity: 1; transform: none; } }
@keyframes trStem  { from { opacity: 1; transform: scaleY(0); } to { opacity: 1; transform: none; } }
@keyframes trCup   { 0% { opacity: 0; transform: translateY(70px) rotate(180deg) scale(.45); } 25% { opacity: 1; } 100% { opacity: 1; transform: none; } }
@keyframes trHL    { from { opacity: 1; transform: rotate(95deg) scale(.4); } to { opacity: 1; transform: none; } }
@keyframes trHR    { from { opacity: 1; transform: rotate(-95deg) scale(.4); } to { opacity: 1; transform: none; } }
@keyframes trSparks { 0% { opacity: 1; transform: scale(.6); } 100% { opacity: 0; transform: scale(1.25); } }
@keyframes trStar  { from { opacity: 0; transform: scale(0) rotate(-200deg); } to { opacity: 1; transform: none; } }
.prize-sweep { transform: translateX(-80px); opacity: 0; }
.prize-in .prize-sweep { animation: prizeSweep .8s ease-out .75s 1 both; }
@keyframes prizeSweep { 0% { transform: translateX(-80px); opacity: 0; } 30% { opacity: .85; } 100% { transform: translateX(220px); opacity: 0; } }
/* pass cards + stat tiles: lift, glow and a sheen on hover */
.lift-card { transition: transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s ease, border-color .25s ease; }
.lift-card:hover { transform: translateY(-8px); }
.lift-card::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0;
  background: linear-gradient(115deg, transparent 40%, rgba(255,255,255,.12) 50%, transparent 60%);
  background-size: 220% 100%; background-position: 150% 0; transition: opacity .3s ease;
}
.lift-card:hover::after { opacity: 1; animation: cardSheen 1s ease-out; }
@keyframes cardSheen { from { background-position: 150% 0; } to { background-position: -40% 0; } }
.stat-tile { transition: transform .22s cubic-bezier(.2,.8,.2,1), box-shadow .22s ease, border-color .22s ease; }
.stat-tile:hover { transform: translateY(-6px); }
.stat-tile .stat-ico { transition: transform .22s cubic-bezier(.2,1.5,.4,1); }
.stat-tile:hover .stat-ico { transform: scale(1.14) rotate(-6deg); }
.prize-rise { opacity: 0; }
.prize-in .prize-rise { animation: prizeRise .7s cubic-bezier(.2,.8,.2,1) both; }
@keyframes prizeRise { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }
.prize-amount { font-family: 'Manrope', ui-sans-serif, system-ui, sans-serif; font-stretch: 125%; font-variant-numeric: tabular-nums; filter: drop-shadow(0 3px 0 rgba(0,0,0,.5)) drop-shadow(0 0 28px rgba(200,215,255,.4)); }
.prize-plus { opacity: 0; margin-left: .04em; }
.prize-plus-on { animation: prizePlus .5s cubic-bezier(.2,1.3,.4,1) both; }
@keyframes prizePlus { from { opacity: 0; transform: scale(.4); } to { opacity: 1; transform: none; } }
.prize-heading-sweep {
  position: absolute; inset: 0; pointer-events: none; border-radius: 12px;
  background: linear-gradient(110deg, transparent 38%, rgba(255,255,255,.55) 50%, transparent 62%);
  background-size: 260% 100%; background-repeat: no-repeat; opacity: 0;
}
.prize-in .prize-heading-sweep { animation: prizeHeadSweep 1.3s ease-out .8s 1 both; }
@keyframes prizeHeadSweep { 0% { background-position: 150% 0; opacity: 1; } 100% { background-position: -50% 0; opacity: 0; } }

/* Transformers-style hero buttons: chamfered armour plates (top-left and bottom-right corners cut).
   Gold = action (REGISTER, EXPLORE); Orbit's energon blue = the second action (MEET THE LEADERS, MY PASS).
   All motion is transform / opacity, so nothing repaints over the 3D canvas. */
.tfb { --cut: 12px; position: relative; display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
  font-weight: 900; text-transform: uppercase; overflow: hidden; isolation: isolate;
  border-radius: 22px; overflow: hidden;
  transition: transform .2s ease, filter .2s ease; }
.tfb:hover { transform: translateY(-2px); filter: brightness(1.08); }
.tfb:active { transform: translateY(0) scale(.98); }
/* "← SITE" cover: the insignia and a thin gold line on the arena's dark, fading into the home page once the 3D is built */
.site-cover { position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.4rem;
  background: radial-gradient(ellipse 60% 50% at 50% 45%, #0b1730, #03050b 70%); transition: opacity .6s ease, visibility .6s; }
.site-cover.is-off { opacity: 0; visibility: hidden; }
.site-cover-bar { position: relative; width: 9rem; height: 2px; overflow: hidden; background: rgba(148,163,184,.2); }
.site-cover-bar i { position: absolute; inset: 0; width: 40%; background: linear-gradient(90deg, transparent, #c2cce3, transparent); animation: coverRun 1.1s ease-in-out infinite; }
@keyframes coverRun { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
/* gold plate with a lit top edge */
.tfb-gold { color: #04050b;
  background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 1px, transparent 1px),
    linear-gradient(180deg, #eef2fa, #c2cce3 55%, #a6b2cf); }
/* Orbit's energon-blue plate with a lit top edge: REGISTER NOW's twin for the second action (MEET THE LEADERS, MY PASS) */
.tfb-blue { color: #031820;
  background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 1px, transparent 1px),
    linear-gradient(180deg, #7ee8fb, #3fe0ff 50%, #0aa5c7); }
/* Google's G on a small white chamfered badge inside a gold key */
.g-badge { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; flex: none; background: #fff;
  border-radius: 13px; overflow: hidden; box-shadow: inset 0 -1px 0 rgba(0,0,0,.15); }
/* steel plate: 1px cyan edge (outer layer) around a gunmetal face */
.tfb-steel { padding: 1px; color: #e2e8f0; font-family: 'Manrope', ui-monospace, monospace;
  background: linear-gradient(135deg, #8aa9ff, rgba(138,169,255,.25) 45%, #a9c2ff); }
.tfb-in { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; overflow: hidden;
  border-radius: calc(22px - 1px); overflow: hidden;
  background: linear-gradient(180deg, rgba(169,194,255,.12) 0 1px, transparent 1px), linear-gradient(180deg, #1e293b, #0b1220); }
/* GET COSMOS ID (signed out): the same gold plate as REGISTER NOW */
.tfb-id-get { --cut: 9px; }
.tfb-id-get .tfb-in { background: none; clip-path: none; }
.tfb-steel:hover .tfb-in { background: linear-gradient(180deg, rgba(169,194,255,.25) 0 1px, transparent 1px), linear-gradient(180deg, #24344d, #0e1a2e); }
/* Transformation console (first visit to a leader) */
.hud-plate { --cut: 16px; position: relative;
  border-radius: 22px; overflow: hidden;
  background: linear-gradient(180deg, rgba(255,255,255,.10) 0 1px, transparent 1px), linear-gradient(180deg, #131b2c, #070b14);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 60%, transparent), inset 0 -22px 36px -24px color-mix(in srgb, var(--c) 55%, transparent); }
.hud-label { font-family: 'Manrope', sans-serif; font-weight: 800; font-stretch: 125%; text-transform: uppercase; letter-spacing: .3em; font-size: 10px; color: #cbd5e1; }
.hud-hatch { width: 34px; height: 9px; }
.hud-live { font-family: 'Manrope', monospace; font-size: 10px; font-weight: 700; letter-spacing: .3em; color: var(--c); animation: hudBlink 1s steps(2, start) infinite; }
@keyframes hudBlink { to { visibility: hidden; } }
.hud-name { font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; letter-spacing: .1em; font-size: clamp(1.5rem, 4.4vw, 2rem); line-height: 1; }
.hud-track { height: 10px; transform: skewX(-24deg); background: repeating-linear-gradient(90deg, rgba(148,163,184,.16) 0 15px, transparent 15px 19px); }
.hud-fill { height: 100%; background: repeating-linear-gradient(90deg, var(--c) 0 15px, transparent 15px 19px); filter: drop-shadow(0 0 5px var(--c)); }
.hud-step { color: #475569; animation: hudStep .45s ease forwards; }
.hud-step-last { animation-name: hudStepLast; }
.hud-chev { color: #334155; }
@keyframes hudStep { to { color: #e2e8f0; } }
@keyframes hudStepLast { to { color: var(--c); text-shadow: 0 0 10px var(--c); } }
@media (prefers-reduced-motion: reduce) { .hud-live { animation: none; } .hud-step { animation-duration: .01s; } }

/* Site scrollbar: the native page scrollbar is hidden (it took width on some pages and not others, which shifted
   the whole layout at every switch); SiteScrollbar shows a gold progress line along the top instead. */
html.custom-scroll { scrollbar-width: none; }
/* No pull-to-refresh / rubber-band at the page ends: on phones a swipe down at the top of the techno-fest page is
   the way back to the home page (see the 'explored' effect), and the browser used to reload the site instead. */
html, body { overscroll-behavior-y: none; }
html.custom-scroll::-webkit-scrollbar { display: none; }
.site-sb { position: fixed; top: 5px; left: 0; right: 0; height: 3px; z-index: 70; opacity: 0; pointer-events: none; overflow: visible;
  background: rgba(15,23,42,.55); transition: opacity .3s ease; }
.site-sb.is-on { opacity: 1; }
.site-sb-thumb { position: absolute; inset: 0; transform-origin: 0 50%; transform: scaleX(0); will-change: transform;
  background: linear-gradient(90deg, rgba(166,178,207,.75), #eef2fa); box-shadow: 0 0 8px rgba(200,215,255,.55), 0 0 2px rgba(253,224,71,.9); }
/* the rocket at the line's leading edge (moved by one transform); its flame flickers */
.site-sb-rocket { position: absolute; left: 0; top: -4.5px; width: 33px; height: 12px; will-change: transform; filter: drop-shadow(0 0 4px rgba(255,120,60,.55)); }
.sb-flame { transform-box: fill-box; transform-origin: 100% 50%; animation: sbFlick .12s ease-in-out infinite alternate; }
@keyframes sbFlick { from { transform: scaleX(.75); opacity: .85; } to { transform: scaleX(1.15); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .sb-flame { animation: none; } }
/* Popups and other inner scroll areas: the same slim, dark, gold-thumbed look */
.custom-scroll .overflow-y-auto { scrollbar-width: thin; scrollbar-color: rgba(200,215,255,.55) transparent; }
.custom-scroll .overflow-y-auto::-webkit-scrollbar { width: 6px; }
.custom-scroll .overflow-y-auto::-webkit-scrollbar-thumb { background: rgba(200,215,255,.55); border-radius: 3px; }
.custom-scroll .overflow-y-auto::-webkit-scrollbar-track { background: transparent; }

/* Header jumps: the destination's content fades up as it arrives */
.jump-in { animation: jumpIn .45s cubic-bezier(.2,.8,.2,1) both; }
@keyframes jumpIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }

/* Allspark roster: armour wall + insignia, fading into plain dark steel at both ends */
.roster-sec { background: transparent; }
/* the leaders' own light on the shared scene: a cool spotlight high up and a warm one low down */
.roster-glow { background: radial-gradient(ellipse 60% 30% at 50% 18%, rgba(56,189,248,.06), transparent 70%),
  radial-gradient(ellipse 70% 35% at 50% 80%, rgba(200,215,255,.05), transparent 70%);
  -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 9rem, #000 calc(100% - 9rem), transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, #000 9rem, #000 calc(100% - 9rem), transparent 100%); }
.roster-bg { -webkit-mask-image: linear-gradient(180deg, transparent 0, transparent 15rem, #000 32rem, #000 calc(100% - 26vh), transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, transparent 15rem, #000 32rem, #000 calc(100% - 26vh), transparent 100%); }
/* plain dark steel behind the heading; the plates fade in below it */
.roster-ins-track { top: 13rem; }
.roster-wall { background-position: center top; background-size: 960px 480px; background-repeat: repeat; opacity: .9; }
.roster-wall::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse 80% 60% at 50% 50%, transparent 35%, rgba(3,5,11,.7) 100%); }
.roster-insignia { opacity: .75; }
.tier-low .roster-bot img, .tier-low .roster-bot > div { filter: none !important; }
.cosmic-art { width: 100%; height: 100%; overflow: visible; }
.ca-spin { animation: caSpin 60s linear infinite; }
.ca-spin-slow { animation: caSpin 140s linear infinite; }
.ca-wave { animation: caWave 3.2s ease-out infinite; }
.ca-twinkle { animation: caTwinkle 2.8s ease-in-out infinite; }
@keyframes caSpin { to { transform: rotate(360deg); } }
@keyframes caWave { 0% { transform: scale(.4); opacity: .9; } 100% { transform: scale(2.6); opacity: 0; } }
@keyframes caTwinkle { 0%, 100% { opacity: .9; } 50% { opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .ca-spin, .ca-spin-slow, .ca-wave, .ca-twinkle { animation: none; } }
.tier-low .ca-spin, .tier-low .ca-spin-slow, .tier-low .ca-wave, .tier-low .ca-twinkle { animation: none; }

/* Announcements: plain dark steel between the techno-fest page and the prizes (both meet it on #03050b) */
.ann-sec { background: #03050b; }
/* comms panel: cyan glow and scan lines, faded out at the top and bottom so the section has no hard edge */
.ann-bg { background: radial-gradient(ellipse 55% 60% at 50% 45%, rgba(138,169,255,.08), transparent 72%),
    repeating-linear-gradient(180deg, rgba(63,224,255,.045) 0 1px, transparent 1px 5px);
  -webkit-mask-image: linear-gradient(180deg, transparent, #000 25%, #000 70%, transparent); mask-image: linear-gradient(180deg, transparent, #000 25%, #000 70%, transparent); }
/* announcement date tile: dark steel, gold top edge, chamfered like the rest of the site */
.ann-date { flex: none; display: flex; flex-direction: column; align-items: center; width: 3.6rem; padding: .5rem 0 .45rem;
  background: linear-gradient(180deg, #141d30, #0a111e); box-shadow: inset 0 2px 0 #c2cce3, inset 0 0 0 1px rgba(148,163,184,.22);
  border-radius: 12px; overflow: hidden; }
.ann-day { font-family: var(--cz-title); font-weight: 900; font-size: 1.85rem; line-height: 1; color: #f8fafc; }
.ann-mon { margin-top: .25rem; font-family: 'Manrope', ui-monospace, monospace; font-size: .62rem; font-weight: 700; letter-spacing: .2em; margin-right: -.2em; color: #c2cce3; }
.ann-yr { margin-top: .05rem; font-family: 'Manrope', ui-monospace, monospace; font-size: .55rem; letter-spacing: .14em; margin-right: -.14em; color: #64748b; }

/* Timeline: sticky title on the left, a rail on the right that fills as it scrolls past */
.tl-sec { background: transparent; }
.tl-sec::before { content: ''; position: absolute; inset: 0; pointer-events: none;
  /* a warm glow on the shared scene; no edges of its own, so the section has no visible top or bottom line */
  background: radial-gradient(60rem 30rem at 85% 22rem, rgba(166,178,207,.07), transparent 70%); }
.tl-block { display: grid; gap: 2.25rem; }
.tl-block + .tl-block { margin-top: calc(var(--sec-y) * 2); }
@media (min-width: 1024px) {
  .tl-block { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 2.5rem; align-items: start; }

}
.tl-num { font-family: ui-monospace, monospace; font-size: .75rem; font-weight: 700; color: #c2cce3; letter-spacing: .2em;
  padding-bottom: 2px; border-bottom: 2px solid rgba(200,215,255,.6); }
/* The heading column scrolls with the page (it no longer sticks), and the big titles are sized from the column's own
   width (cqi), not the screen's: the longest word (HACKATHON) always fits, at any screen size. */
.tl-head, .sec-col { container-type: inline-size; }
/* prize section: the internship note under the hackathon podium */
.intern-title { font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; letter-spacing: .02em; word-spacing: .2em;
  font-size: clamp(1.6rem, 3.4vw, 2.3rem); line-height: 1; color: #f8fafc; }
.intern-sub { margin-top: .3rem; font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; letter-spacing: .02em; word-spacing: .2em;
  font-size: clamp(1.15rem, 2.4vw, 1.6rem); line-height: 1.05;
  background: linear-gradient(180deg, #e2e8f4 0%, #a6b2cf 60%, #8591b2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
/* Gallery: chamfered frames with a gold edge on the page's dark; the first photo is the feature */
.gal-sec { background: transparent; }
.gal-sec::before { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(56rem 28rem at 50% 30%, rgba(200,215,255,.06), transparent 70%); }
.gal-row { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 1rem; }
.gal-strip { position: relative; overflow: hidden; padding: .25rem 0;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent); mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent); }
/* each photo carries its own gap (margin) so the two copies are exactly equal and the loop has no seam */
.gal-track { display: flex; width: max-content; animation: galRun var(--dur, 40s) linear infinite; will-change: transform; }
.gal-track .gal-item { margin-right: 1rem; }
.gal-strip:hover .gal-track, .gal-strip:focus-within .gal-track { animation-play-state: paused; }
@keyframes galRun { from { transform: translateX(-50%); } to { transform: translateX(0); } }   /* moves rightward */
@media (prefers-reduced-motion: reduce) {
  .gal-strip { overflow-x: auto; -webkit-mask-image: none; mask-image: none; }
  .gal-track { animation: none; }
  .gal-track .gal-item[aria-hidden="true"] { display: none; }
}
.gal-item { flex: none; }
.gal-frame { --cut: 16px; --gh: clamp(220px, 28vw, 340px); position: relative; display: block; height: var(--gh); overflow: hidden; cursor: zoom-in;
  background: #0b1220;
  border-radius: 22px; overflow: hidden; }
.gal-frame img { display: block; height: 100%; width: auto; max-width: none; transition: transform .6s cubic-bezier(.2,.8,.2,1), filter .4s ease; filter: saturate(.92); }
.gal-frame::after { content: ''; position: absolute; inset: 0; pointer-events: none; clip-path: inherit;
  box-shadow: inset 0 0 0 1px rgba(200,215,255,.35), inset 0 -70px 60px -40px rgba(3,5,11,.85); transition: box-shadow .3s ease; }
.gal-frame:hover img, .gal-frame:focus-visible img { transform: scale(1.06); filter: saturate(1.05); }
.gal-frame:hover::after, .gal-frame:focus-visible::after { box-shadow: inset 0 0 0 2px rgba(200,215,255,.85), inset 0 -70px 60px -40px rgba(3,5,11,.85); }
.gal-cap { position: absolute; left: 0; right: 0; bottom: 0; z-index: 1; display: flex; align-items: center; gap: .6rem; padding: .7rem .9rem; text-align: left; }
.gal-tag { flex: none; padding: .18rem .5rem; font-family: 'Manrope', sans-serif; font-stretch: 115%; font-weight: 800; font-size: .6rem; letter-spacing: .2em;
  text-transform: uppercase; color: #0b0f17; background: linear-gradient(180deg, #eef2fa, #a6b2cf); }
.gal-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; font-size: .85rem; color: #f8fafc; }
/* the viewer */
.gal-view { position: fixed; inset: 0; z-index: 90; display: flex; align-items: center; justify-content: center; padding: 3.5rem 1rem; background: rgba(3,5,11,.94); }
.gal-view-frame { --cut: 22px; position: relative; max-width: min(1200px, 100%); max-height: 100%; display: flex; flex-direction: column;
  border-radius: 22px; overflow: hidden;
  background: #0b1220; box-shadow: inset 0 0 0 1px rgba(200,215,255,.45); }
.gal-view-frame img { display: block; max-width: 100%; max-height: calc(100dvh - 10rem); object-fit: contain; }
.gal-view-cap { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .75rem 1rem; }
.gal-view-cap > span:first-child { display: flex; align-items: center; gap: .6rem; }
.gal-count { flex: none; font-family: 'Manrope', ui-monospace, monospace; font-size: .75rem; letter-spacing: .2em; color: #c2cce3; }
.gal-nav, .gal-close { position: absolute; display: flex; align-items: center; justify-content: center; color: #f8fafc;
  background: rgba(15,23,42,.85); box-shadow: inset 0 0 0 1px rgba(200,215,255,.45); transition: background .2s ease, color .2s ease; }
.gal-nav { top: 50%; width: 2.75rem; height: 2.75rem; transform: translateY(-50%); }
.gal-prev { left: .75rem; } .gal-next { right: .75rem; }
.gal-close { top: .9rem; right: .9rem; width: 2.5rem; height: 2.5rem; }
.gal-nav:hover, .gal-close:hover { background: #c2cce3; color: #0b0f17; }
@media (prefers-reduced-motion: reduce) { .gal-frame img { transition: none; } }

/* Contact dossier: a chamfered dark-steel panel with a gold edge and corner brackets; person cards with a call key */
.dossier { --cut: 22px; position: relative; padding: 2rem 1.25rem 1.5rem; background: linear-gradient(180deg, rgba(200,215,255,.07) 0 1px, transparent 1px), linear-gradient(180deg, #0c1322, #070b14);
  border-radius: 22px; overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(200,215,255,.28); }
@media (min-width: 640px) { .dossier { padding: 2.5rem 2.5rem 1.75rem; } }
.dossier .sec-title { margin-top: .5rem; }
.dos-sub { margin-top: .7rem; font-family: 'Manrope', sans-serif; font-stretch: 112%; font-weight: 600; font-size: .72rem; letter-spacing: .16em; text-transform: uppercase; color: #94a3b8; line-height: 1.7; }
.dos-rule { height: 1px; margin: 1.6rem 0; background: linear-gradient(90deg, rgba(200,215,255,.55), rgba(138,169,255,.25) 50%, transparent); }
.dos-group { display: flex; align-items: center; gap: .6rem; margin-bottom: .9rem; font-family: 'Manrope', sans-serif; font-stretch: 125%; font-weight: 800;
  font-size: .78rem; letter-spacing: .3em; text-transform: uppercase; }
.dos-group i { width: 8px; height: 8px; transform: rotate(45deg); }
.dos-group.dos-gold { color: #c2cce3; } .dos-group.dos-gold i { background: #c2cce3; box-shadow: 0 0 8px rgba(200,215,255,.8); }
.dos-group.dos-cyan { color: #a9c2ff; } .dos-group.dos-cyan i { background: #8aa9ff; box-shadow: 0 0 8px rgba(138,169,255,.8); }
.dos-grid { display: grid; gap: .85rem; }
@media (min-width: 768px) {
  .dos-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dos-grid > :last-child:nth-child(odd) { grid-column: 1 / -1; justify-self: center; width: calc(50% - .43rem); }
}
.dos-card { --cut: 12px; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.05rem 1.15rem;
  background: linear-gradient(180deg, rgba(148,163,184,.08) 0 1px, transparent 1px), linear-gradient(180deg, #111a2b, #0a101c);
  border-radius: 22px; overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(71,85,105,.55), inset 3px 0 0 var(--edge); }
.dos-card.dos-gold { --edge: #c2cce3; } .dos-card.dos-cyan { --edge: #8aa9ff; }
.dos-name { font-family: var(--cz-title); font-weight: 900; font-size: 1.3rem; line-height: 1.05; text-transform: uppercase; color: #f8fafc;
  overflow-wrap: anywhere; }
.dos-role { margin-top: .3rem; font-family: 'Manrope', ui-monospace, monospace; font-size: .68rem; letter-spacing: .16em; text-transform: uppercase; color: #94a3b8; }
.dos-call { --cut: 8px; flex: none; display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .8rem; white-space: nowrap;
  font-family: 'Manrope', ui-monospace, monospace; font-weight: 700; font-size: .85rem; letter-spacing: .04em; color: #e2e8f4;
  background: rgba(200,215,255,.1); box-shadow: inset 0 0 0 1px rgba(200,215,255,.55);
  border-radius: 22px; overflow: hidden; transition: background .2s ease, color .2s ease; }
.dos-card.dos-cyan .dos-call { color: #c7d7ff; background: rgba(138,169,255,.1); box-shadow: inset 0 0 0 1px rgba(138,169,255,.55); }
.dos-call:hover { background: rgba(200,215,255,.22); color: #fff; }
.dos-card.dos-cyan .dos-call:hover { background: rgba(138,169,255,.22); }
@media (max-width: 420px) { .dos-card { flex-direction: column; align-items: flex-start; } }
.sec-col .sec-title { font-size: clamp(2.4rem, 17.5cqi, 4.6rem); }
.tl-big { margin-top: .9rem; font-family: var(--cz-title); font-weight: 900; text-transform: uppercase;
  font-size: clamp(3.4rem, 9vw, 6.25rem); font-size: clamp(2.6rem, 20cqi, 6.25rem); line-height: .9; letter-spacing: .01em;
  background: linear-gradient(180deg, #e2e8f4 0%, #a6b2cf 55%, #8591b2 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 18px rgba(166,178,207,.25)); }
.tl-sub { margin-top: 1.1rem; color: #94a3b8; font-size: .95rem; max-width: 24rem; }
.tl-sub p { margin-top: .75rem; }
.tl-tabs { position: relative; display: inline-flex; gap: .4rem; padding: .3rem; border: 1px solid #1e293b; background: rgba(2,6,23,.8);
  border-radius: 22px; overflow: hidden; }
.tl-tab-pill { position: absolute; border-radius: 15px; background: linear-gradient(180deg, #eef2fa, #a6b2cf); pointer-events: none;
  transition: left .55s cubic-bezier(.65,0,.35,1), width .55s cubic-bezier(.65,0,.35,1); }
.tl-tab { position: relative; z-index: 1; }
@media (prefers-reduced-motion: reduce) { .tl-tab-pill { transition: none; } }
.tl-tab { padding: .55rem 1rem; font-family: ui-monospace, monospace; font-size: .7rem; font-weight: 700; letter-spacing: .22em; text-transform: uppercase;
  color: #f8fafc; transition: color .2s ease, background .2s ease; }
.tl-tab:hover { color: #e2e8f4; }
.tl-tab.is-on { color: #0b0f17; transition: color .3s ease .2s;
  border-radius: 15px; overflow: hidden; }

.tl-rail { --tl-fill: 0px; position: relative; padding-left: 2.25rem; }
.tl-rail::before, .tl-rail::after { content: ''; position: absolute; left: 7px; top: 8px; width: 2px; }
.tl-rail::before { height: var(--tl-end, 0px); background: linear-gradient(180deg, #334155, rgba(51,65,85,.4)); }
.tl-rail::after { height: var(--tl-fill); background: linear-gradient(180deg, #eef2fa, #a6b2cf 70%, #8591b2);
  box-shadow: 0 0 10px rgba(166,178,207,.55); transition: height .25s ease-out; }
.tl-item { position: relative; padding-bottom: 2.6rem; }
.tl-item:last-child { padding-bottom: 0; }
.tl-compact { display: grid; grid-auto-rows: 1fr; }   /* every row as tall as the tallest: equal gaps between the nodes */
.tl-compact .tl-item, .tl-compact .tl-item:last-child { padding-bottom: 1.9rem; }
.tl-node { position: absolute; left: -2.25rem; top: 0; width: 16px; height: 16px; z-index: 1;
  background: #0b1220; border: 2px solid #475569; transform: rotate(45deg) scale(.8);
  transition: background .3s ease, border-color .3s ease, transform .3s ease, box-shadow .3s ease; }
.tl-item.is-on .tl-node { background: #c2cce3; border-color: #e2e8f4; transform: rotate(45deg) scale(1);
  box-shadow: 0 0 0 4px rgba(200,215,255,.15), 0 0 14px rgba(200,215,255,.7); }
.tl-when { font-family: var(--cz-title); font-size: 1.5rem; font-weight: 900; letter-spacing: .04em;
  text-transform: uppercase; color: #64748b; line-height: 1; margin-top: -2px; transition: color .3s ease; }
.tl-compact .tl-when { font-size: 1.25rem; letter-spacing: .03em; margin-top: -1px; }
@media (min-width: 640px) { .tl-compact .tl-item { grid-template-columns: 12.5rem minmax(0, 1fr); } }
.tl-item.is-on .tl-when { color: #c2cce3; }
.tl-title { margin-top: .35rem; font-family: var(--cz-title); font-weight: 800; font-size: 1.35rem; line-height: 1.2;
  color: #cbd5e1; letter-spacing: .01em; transition: color .3s ease; }
.tl-item.is-on .tl-title { color: #fff; }
.tl-text { margin-top: .4rem; color: #94a3b8; font-size: .95rem; line-height: 1.6; }
@media (min-width: 640px) {
  .tl-item { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr); gap: 1.25rem; }
  .tl-title { margin-top: -4px; }
}
.tl-times { margin-top: .8rem; display: grid; gap: .35rem; }
.tl-times li { display: flex; align-items: center; gap: .9rem; color: #e2e8f0; font-size: .95rem; }
/* each time as a small gold tag, in the same condensed type as the timeline's dates */
.tl-t { flex: none; min-width: 6.4rem; padding: .22rem .6rem .2rem; font-family: var(--cz-title); font-weight: 800;
  font-size: .98rem; letter-spacing: .05em; color: #e2e8f4; background: linear-gradient(90deg, rgba(200,215,255,.16), rgba(200,215,255,.03));
  border-left: 2px solid #c2cce3; }
.tl-row { display: grid; gap: .45rem 1rem; padding: .9rem 0; }
.tl-row + .tl-row { border-top: 1px solid rgba(51,65,85,.6); }
@media (min-width: 640px) { .tl-row { grid-template-columns: 10.5rem minmax(0, 1fr); align-items: baseline; } }
.tl-names { display: flex; flex-wrap: wrap; gap: .3rem 1.4rem; }
.tl-name { position: relative; padding-left: .85rem; font-family: var(--cz-title); font-weight: 800; text-transform: uppercase;
  font-size: 1.2rem; line-height: 1.15; color: #f1f5f9; letter-spacing: .01em; }
.tl-name::before { content: ''; position: absolute; left: 0; top: .42em; width: 5px; height: 5px; transform: rotate(45deg); background: #c2cce3;
  box-shadow: 0 0 6px rgba(200,215,255,.7); }
.tl-note { margin-top: .3rem; color: #94a3b8; font-size: .85rem; line-height: 1.5; }
/* laptops: a day's box is short so the Key Dates column beside it does not run on: the workshop takes a full row
   (label left), the technical and non-technical events sit side by side under it, label on top */
@media (min-width: 1024px) {
  .tl-groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 1.25rem; }
  .tl-groups .tl-row:first-child { grid-column: 1 / -1; }
  .tl-groups .tl-row:not(:first-child) { grid-template-columns: none; align-content: start; gap: .5rem; }
  .tl-groups .tl-row:nth-child(3) { border-top: 1px solid rgba(51,65,85,.6); }
  .tl-groups .tl-row:nth-child(n+2) { border-top: 1px solid rgba(51,65,85,.6); }
  .tl-groups .tl-row:nth-child(3) { position: relative; }
  .tl-groups .tl-row:nth-child(3)::before { content: ''; position: absolute; left: -.65rem; top: .85rem; bottom: .85rem; width: 1px; background: rgba(51,65,85,.6); }
  .tl-groups .tl-name { font-size: 1.1rem; }
}
@media (prefers-reduced-motion: reduce) { .tl-rail::after, .tl-node, .tl-when, .tl-title { transition: none; } }

/* Food & Stay: base-camp blueprint (cyan, left) meets an energon-cube stack (gold, right) */
.fs-bg { background: radial-gradient(ellipse 70% 60% at 50% 40%, rgba(200,215,255,.07), transparent 70%), linear-gradient(180deg, #03050b, #060a14 45%, #03050b); }
.fs-blueprint { background-image: linear-gradient(rgba(63,224,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(63,224,255,.08) 1px, transparent 1px),
    linear-gradient(rgba(63,224,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(63,224,255,.035) 1px, transparent 1px);
  background-size: 96px 96px, 96px 96px, 24px 24px, 24px 24px;
  -webkit-mask-image: radial-gradient(ellipse 80% 75% at 50% 45%, #000 30%, transparent 85%); mask-image: radial-gradient(ellipse 80% 75% at 50% 45%, #000 30%, transparent 85%); }
.fs-cubes { opacity: .09;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='84' height='96' viewBox='0 0 84 96' fill='none' stroke='%23facc15' stroke-width='1.3'%3E%3Cpath d='M42 8 70 24v32L42 72 14 56V24z'/%3E%3Cpath d='M14 24l28 16 28-16M42 40v32'/%3E%3Cpath d='M42 40 56 32M42 40 28 32' stroke-opacity='.5'/%3E%3C/svg%3E");
  background-size: 84px 96px;
  -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 50%, #000 25%, transparent 85%); mask-image: radial-gradient(ellipse 85% 80% at 50% 50%, #000 25%, transparent 85%); }
.fs-card { --cut: 22px; position: relative; padding: 1px;
  background: linear-gradient(140deg, var(--a), rgba(51,65,85,.45) 35%, rgba(51,65,85,.3) 70%, var(--a2));
  border-radius: 22px; overflow: hidden; }
.fs-card-in { height: 100%; display: flex; flex-direction: column; padding: 1.5rem; background: linear-gradient(180deg, rgba(11,18,32,.96), rgba(6,10,20,.96));
  border-radius: 22px; overflow: hidden; }
@media (min-width: 640px) { .fs-card-in { padding: 1.75rem 2rem; } }
/* laptops: the page is one screen, so the heading and the boxes are a little more compact */
@media (min-width: 1024px) {
  .fs-page .sec-title { margin-top: .3rem; font-size: clamp(2rem, 3vw, 2.8rem); }
  .fs-card-in { padding: 1.1rem 1.6rem 1.2rem; }
  .fs-h { margin-top: .45rem; font-size: 1.65rem; }
  .fs-page .fs-input { padding: .6rem .9rem; }
  .fs-page .fs-choice, .fs-page .fs-choice-lg { padding: .62rem .6rem; }
  .fs-page .fs-lbl { margin-bottom: .35rem; }
  .fs-page .fs-price { font-size: 4.2rem; }
  .fs-meals li { padding: .45rem 0; }
}
/* short laptop screens: drop the intro line under the title so both boxes still fit without scrolling */
@media (min-width: 1024px) and (max-height: 760px) { .fs-page .fs-sub { display: none; } }
.fs-stay { --a: rgba(63,224,255,.75); --a2: rgba(200,215,255,.3); --acc: #3fe0ff; }
.fs-food { --a: rgba(200,215,255,.85); --a2: rgba(251,146,60,.4); --acc: #c2cce3; }
.fs-step { font-family: var(--cz-title); font-weight: 900; font-size: 1.6rem; line-height: 1; color: var(--acc); }
.fs-kicker { display: inline-flex; align-items: center; gap: .45rem; font-size: 11px; font-weight: 800; letter-spacing: .3em; text-transform: uppercase; color: var(--acc); }
.fs-h { margin-top: 1rem; font-family: var(--cz-title); font-weight: 900; text-transform: uppercase; line-height: .95;
  font-size: clamp(1.9rem, 4.2vw, 2.6rem); color: #f8fafc; letter-spacing: .01em; }
.fs-lbl { display: block; margin-bottom: .45rem; font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; letter-spacing: .2em; color: #94a3b8; }
.fs-input { width: 100%; padding: .8rem 1rem; font-size: .9rem; color: #f8fafc; background: #050913; border: 1px solid rgba(51,65,85,.9);
  border-radius: 22px; overflow: hidden; outline: none; transition: border-color .2s; }
.fs-input:focus { border-color: var(--acc); }
.fs-input::placeholder { color: #475569; }
.fs-choice { position: relative; padding: .8rem .6rem; text-align: center; font-size: 12px; font-weight: 800; letter-spacing: .14em; color: #cbd5e1;
  background: #050913; border: 1px solid rgba(51,65,85,.9); transition: color .2s, border-color .2s, background-color .2s;
  border-radius: 22px; overflow: hidden; }
.fs-choice:hover { color: #fff; border-color: rgba(148,163,184,.8); }
.fs-choice.is-on { color: #e0fbff; border-color: var(--acc); background: rgba(63,224,255,.12); box-shadow: inset 0 0 0 1px rgba(63,224,255,.35); }
.fs-choice-lg { padding: 1rem .6rem; }
.fs-done { padding: 1.1rem 1.25rem; border: 1px solid rgba(16,185,129,.45); background: rgba(16,185,129,.06);
  border-radius: 22px; overflow: hidden; }
.fs-only { margin-top: 1.1rem; padding: .3rem .6rem; font-size: 10px; font-weight: 900; letter-spacing: .2em; color: #0b0b0b; background: #c2cce3; white-space: nowrap;
  border-radius: 13px; overflow: hidden; }
.fs-price { font-family: var(--cz-title); font-weight: 900; line-height: .85; font-size: clamp(4rem, 9vw, 5.5rem);
  background: linear-gradient(180deg, #fff7d6 0%, #eef2fa 35%, #a6b2cf 75%, #8aa9ff 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 18px rgba(166,178,207,.25)); }
.fs-meals { border-top: 1px solid rgba(51,65,85,.6); }
.fs-meal-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
.fs-meal-row li { display: flex; flex-direction: column; gap: .15rem; padding: .5rem .7rem; background: rgba(200,215,255,.05); box-shadow: inset 0 0 0 1px rgba(200,215,255,.18);
  border-radius: 18px; overflow: hidden; }
.fs-poll { margin-top: auto; padding: .85rem 1rem .9rem; background: rgba(3,7,16,.7); box-shadow: inset 0 0 0 1px rgba(200,215,255,.28);
  border-radius: 22px; overflow: hidden; }
.fs-count-tag { padding: .15rem .45rem; font-size: 9px; font-weight: 900; letter-spacing: .18em; color: #e2e8f4; box-shadow: inset 0 0 0 1px rgba(200,215,255,.45); white-space: nowrap; }
.fs-choice-gold.is-on { color: #fff7d6; border-color: #c2cce3; background: rgba(200,215,255,.14); box-shadow: inset 0 0 0 1px rgba(200,215,255,.4); }
.fs-meals li { display: flex; align-items: baseline; gap: .75rem; padding: .7rem 0; border-bottom: 1px solid rgba(51,65,85,.6); }
.fs-meal { font-family: var(--cz-title); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: #f8fafc; }
.fs-dots { flex: 1; border-bottom: 1px dashed rgba(148,163,184,.25); transform: translateY(-3px); }

/* Passes: access-vault backdrop */
.pv2-bg { background: radial-gradient(ellipse 65% 45% at 50% 30%, rgba(200,215,255,.07), transparent 70%),
  radial-gradient(ellipse 90% 60% at 50% 75%, rgba(138,169,255,.05), transparent 70%); }
.pv2-grid { background-image: linear-gradient(rgba(148,163,184,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.06) 1px, transparent 1px);
  background-size: 56px 56px; -webkit-mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, transparent 80%); mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, transparent 80%); }
@media (prefers-reduced-motion: reduce) { .jump-in { animation: none; } }

/* FAQ ("Intel briefing"): dark steel with a faint hex grid; chamfered panels that open with a cyan edge */
.faq-bg { background: radial-gradient(ellipse 60% 40% at 50% 18rem, rgba(138,169,255,.08), transparent 70%); }

/* Each see-through section's own backdrop (glow, grid) fades to nothing at its top and bottom edges, so where one
   section meets the next there is no line: only the shared scene runs across the join. */
.pv2-bg, .guests-glow, .sponsors-glow, .tl-sec::before, .gal-sec::before, .faq-bg,
.guests-sec .tf-hex, .sponsors-sec .tf-hex {
  -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 9rem, #000 calc(100% - 9rem), transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, #000 9rem, #000 calc(100% - 9rem), transparent 100%); }

/* ---- The shared scene from the passes down (CybertronWorld): Cybertron at night ---- */
.cyb-world { position: relative; isolation: isolate; }
/* sticky: it stays on screen while every section from the passes to the FAQ scrolls over it */
.cyb-world-bg { position: sticky; top: 0; height: 100vh; margin-bottom: -100vh; z-index: 0; pointer-events: none; overflow: hidden; }
.cyb-sky { background:
  radial-gradient(ellipse 55% 40% at 18% 30%, rgba(224,82,156,.10), transparent 70%),
  radial-gradient(ellipse 50% 45% at 82% 22%, rgba(168,116,255,.11), transparent 70%),
  radial-gradient(ellipse 70% 40% at 60% 70%, rgba(78,168,255,.08), transparent 72%),
  radial-gradient(ellipse 40% 30% at 30% 80%, rgba(245,185,66,.05), transparent 70%),
  linear-gradient(180deg, #04050b 0%, #070816 45%, #0a0b1d 75%, #05060e 100%); }
.cyb-shards { opacity: .5; }
/* the glow at the foot of the towers, as if the city's streets were lit */
.cyb-haze { height: 16vh; background: linear-gradient(180deg, transparent, rgba(200,215,255,.05) 55%, rgba(3,5,11,.85)); }
.cyb-vignette { background: radial-gradient(ellipse 85% 75% at 50% 45%, transparent 55%, rgba(3,5,11,.65) 100%); }
/* the leaders' armour wall above ends on dark steel: the scene rises out of it over a long fade, no edge */
.cyb-world-in { position: absolute; inset: 0 0 auto 0; height: 70vh; z-index: 0; pointer-events: none;
  background: linear-gradient(180deg, #03050b 0%, rgba(3,5,11,.85) 30%, rgba(3,5,11,0) 100%); }
/* the footer carries the scene's last colours on, so the site ends without a seam */
.cyb-footer { background: radial-gradient(ellipse 70% 60% at 50% 0%, rgba(200,215,255,.05), transparent 70%),
  linear-gradient(180deg, #05080f 0%, #04070e 45%, #03050b 100%); }
.faq-label { background: linear-gradient(90deg, #cffafe, #a9c2ff 50%, #8aa9ff); -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 0 10px rgba(138,169,255,.35)); }
.faq-item { --cut: 14px; position: relative; background: linear-gradient(180deg, rgba(148,163,184,.10) 0 1px, transparent 1px), linear-gradient(180deg, #0d1422, #090e19);
  border-radius: 22px; overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(71,85,105,.45); transition: box-shadow .3s ease, background .3s ease; }
.faq-item:hover { box-shadow: inset 0 0 0 1px rgba(100,116,139,.7); }
.faq-item.is-open { background: linear-gradient(180deg, rgba(169,194,255,.22) 0 1px, transparent 1px), linear-gradient(180deg, #0f1a2b, #0a111e);
  box-shadow: inset 0 0 0 1px rgba(138,169,255,.55), inset 3px 0 0 0 #c2cce3, inset 0 0 40px -12px rgba(138,169,255,.35); }
/* Big condensed gold-to-ember numbers, the same gradient as the section headlines (KEY DATES etc.) */
.faq-num { flex-shrink: 0; width: 2.5rem; font-family: var(--cz-title); font-weight: 900; font-size: 2.4rem;
  line-height: .9; letter-spacing: -.01em; font-variant-numeric: tabular-nums;
  /* closed: dim steel; only the open question's number lights up in gold */
  background: linear-gradient(180deg, #64748b 0%, #475569 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  transition: filter .3s ease; }
.faq-item:hover .faq-num { background-image: linear-gradient(180deg, #94a3b8 0%, #64748b 100%); }
.faq-item.is-open .faq-num { background-image: linear-gradient(180deg, #eef2fa 0%, #c2cce3 45%, #8aa9ff 100%); }
@media (min-width: 640px) { .faq-num { width: 3.1rem; font-size: 3rem; } }
.faq-key { --c: 8px; position: relative; flex: none; width: 36px; height: 36px; color: #cbd5e1;
  border-radius: 22px; overflow: hidden;
  background: #121b2c; box-shadow: inset 0 0 0 1px rgba(100,116,139,.6); transition: transform .35s cubic-bezier(.2,.8,.2,1), color .3s ease, box-shadow .3s ease; }
.faq-key i { position: absolute; left: 50%; top: 50%; width: 12px; height: 2px; margin: -1px 0 0 -6px; background: currentColor; border-radius: 1px; }
.faq-key i + i { transform: rotate(90deg); }
.faq-item.is-open .faq-key { transform: rotate(135deg); color: #a9c2ff; box-shadow: inset 0 0 0 1px rgba(138,169,255,.8); }
.faq-q:focus-visible { outline: 2px solid #a9c2ff; outline-offset: -4px; }
.faq-a { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .35s cubic-bezier(.2,.8,.2,1); }
.faq-item.is-open .faq-a { grid-template-rows: 1fr; }
@media (prefers-reduced-motion: reduce) { .faq-a, .faq-key { transition: none; } }

/* Armour plates: every panel and popup gets two cut corners (top-left, bottom-right) like the buttons, with
   the panel's own border colour drawn along each cut (the pseudo-elements inherit it). */
.tf-plate { --cut: 22px; position: relative; border-radius: 14px !important;
  border-radius: 22px; overflow: hidden; }
.tf-plate-sm { --cut: 12px; }
.tf-plate.overflow-y-auto { overflow-x: hidden; }
.tf-plate::before, .tf-plate::after { content: ''; position: absolute; z-index: 2; width: calc(var(--cut) * 1.4142); height: 0;
  border-top: 2px solid; border-color: inherit; pointer-events: none; }
.tf-plate::before { top: 0; left: 0; transform-origin: 0 0; transform: translateY(var(--cut)) rotate(-45deg); }
.tf-plate::after { bottom: 0; right: 0; transform-origin: 100% 0; transform: translateY(calc(var(--cut) * -1)) rotate(-45deg); }
/* Themed action buttons (REGISTER, ENTER ARENA, GET A PASS …): chamfered keys with a lit top edge */
.tfb-c { border-radius: 14px !important; --k: 10px;
  border-radius: 22px; overflow: hidden;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.35), inset 0 -2px 0 rgba(0,0,0,.25); transition: filter .2s ease, transform .2s ease; }
.tfb-c:hover { filter: brightness(1.1); }
/* leader links: the steel key with an edge in that leader's colour */
.tfb-lead { color: #e2e8f0; background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 25%, transparent) 45%, var(--c)); }
.tfb-lead:hover .tfb-in { background: linear-gradient(180deg, rgba(255,255,255,.12) 0 1px, transparent 1px), linear-gradient(180deg, #1c2638, #0d1524); }
/* "Included in" passes: small access keycards (colour notch, name, price in the pass colour) */
.pass-key { --cut: 7px; display: inline-flex; align-items: center; gap: .6rem; padding: .5rem .85rem .5rem .6rem;
  font-family: 'Manrope', monospace; font-size: 10px; font-weight: 700; letter-spacing: .16em; color: #e2e8f0;
  border-radius: 22px; overflow: hidden;
  background: linear-gradient(90deg, color-mix(in srgb, var(--c) 22%, transparent), transparent 75%), #0b1220;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 45%, transparent); }
.pass-key i { width: 4px; height: 14px; background: var(--c); box-shadow: 0 0 8px var(--c); transform: skewX(-20deg); }
.pass-key b { color: var(--c); font-weight: 800; }

/* Header ID key: the steel plate with a gold edge and gold lettering (gold = the site's accent) */
.tfb-id { --cut: 9px; --c: #c2cce3; color: color-mix(in srgb, var(--c) 75%, white);
  background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 28%, transparent) 45%, color-mix(in srgb, var(--c) 60%, white)); }
.tfb-id .tfb-in { background: linear-gradient(180deg, color-mix(in srgb, var(--c) 16%, transparent) 0 1px, transparent 1px), linear-gradient(180deg, #172033, #0a101c); }
.tfb-id:hover .tfb-in, .tfb-id.is-on .tfb-in { background: linear-gradient(180deg, color-mix(in srgb, var(--c) 30%, transparent) 0 1px, transparent 1px), linear-gradient(180deg, #212c42, #0f1726); }
/* events count beside "Events under …" */
.ev-count { --cut: 7px; display: inline-flex; align-items: baseline; gap: .4rem; padding: .35rem .7rem; font-family: 'Manrope', monospace;
  font-size: 10px; font-weight: 700; letter-spacing: .2em; color: #cbd5e1;
  border-radius: 22px; overflow: hidden;
  background: color-mix(in srgb, var(--c) 18%, #0b1220); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 60%, transparent); }
.ev-count b { font-size: 15px; color: #fff; letter-spacing: .05em; }
/* Footer social keys: small chamfered plates that light up gold */
.soc-key { --cut: 7px; display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; color: #cbd5e1;
  background: linear-gradient(180deg, rgba(148,163,184,.14) 0 1px, transparent 1px), linear-gradient(180deg, #172033, #0a101c);
  box-shadow: inset 0 0 0 1px rgba(100,116,139,.45);
  border-radius: 22px; overflow: hidden;
  transition: color .2s ease, box-shadow .2s ease, transform .2s ease; }
.soc-key:hover, .soc-key:focus-visible { color: #d3dbec; box-shadow: inset 0 0 0 1px rgba(200,215,255,.8), inset 0 -10px 18px -10px rgba(200,215,255,.45); transform: translateY(-2px); }
/* light sweep on hover */
.tfb-sweep { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.tfb-sweep::before { content: ''; position: absolute; top: -20%; bottom: -20%; left: 0; width: 35%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.5), transparent);
  transform: translateX(-150%) skewX(-20deg); transition: transform .7s cubic-bezier(.3,.7,.2,1); }
.tfb:hover .tfb-sweep::before { transform: translateX(330%) skewX(-20deg); }

/* EXPLORE: the gold plate, larger, with a light sweep, flowing chevrons and an angular pulse glowing outward */
.explore-btn { gap: .6rem; letter-spacing: .32em; font-size: .78rem; padding: .8rem 1.9rem .8rem 2.5rem; }
@media (min-width: 640px) { .explore-btn { font-size: .85rem; padding: .9rem 2.1rem .9rem 2.8rem; } }
.explore-shine { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.explore-shine::before { content: ''; position: absolute; top: -20%; bottom: -20%; left: 0; width: 38%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.75), transparent);
  transform: translateX(-160%) skewX(-20deg); animation: exploreShine 2.8s ease-in-out infinite; will-change: transform; }
.explore-pulse { position: absolute; inset: 0; pointer-events: none; --cut: 12px; background: rgba(200,215,255,.45);
  border-radius: 22px; overflow: hidden;
  animation: explorePulse 2.2s ease-out infinite; will-change: transform, opacity; }
.explore-pulse-2 { animation-delay: 1.1s; }
.explore-chevs { display: inline-flex; flex-direction: column; line-height: 0; margin: -6px 0; }
.explore-chevs svg { margin: -4px 0; animation: exploreChev 1.4s ease-in-out infinite; }
.explore-chevs svg + svg { animation-delay: .2s; }
@keyframes exploreShine { 0%, 45% { transform: translateX(-160%) skewX(-20deg); } 80%, 100% { transform: translateX(330%) skewX(-20deg); } }
@keyframes explorePulse { 0% { transform: scale(1); opacity: .8; } 75%, 100% { transform: scale(1.16, 1.6); opacity: 0; } }
@keyframes exploreChev { 0% { transform: rotate(90deg) translateX(-3px); opacity: 0; } 40% { opacity: 1; } 100% { transform: rotate(90deg) translateX(4px); opacity: 0; } }
/* Short laptop screens (a 1366×768 display leaves ~650px for the page): compact key */
@media (min-width: 640px) and (max-height: 760px) { .explore-btn { padding: .6rem 1.6rem .6rem 2.2rem; font-size: .74rem; } }
@media (prefers-reduced-motion: reduce) { .explore-pulse, .explore-shine::before, .explore-chevs svg { animation: none; } .tfb-sweep::before { transition: none; } }

/* Hero → techno-fest hand-off (vars set by TechnoFestSection on scroll): the hero HUD lifts and fades,
   the fixed 3D arena dims into dark steel. */
.hero-band { opacity: calc(1 - var(--hero-out, 0) * 0.95); transform: translateY(calc(var(--hero-out, 0) * -7vh));
  will-change: opacity, transform; }   /* own layer: the fades in the switches cost no repaint */
.scene-dim { background: #03050b; opacity: calc(var(--scene-dim, 0) * 0.82); will-change: opacity; }
.tf-horizon { --d: clamp(0, calc(var(--p) * 1.6 - 0.1), 1); }
.tf-hz-line { fill: none; stroke: url(#tfHz); stroke-width: 2.2; vector-effect: non-scaling-stroke;
  stroke-dasharray: 1; stroke-dashoffset: calc(1 - var(--d)); filter: drop-shadow(0 0 6px rgba(138,169,255,.9)); }
.tf-hz-core { position: absolute; left: 50%; top: 75%; width: 14px; height: 14px; transform: translate(-50%, -50%) rotate(45deg) scale(calc(0.4 + var(--d) * 0.6));
  background: #fff6c2; box-shadow: 0 0 14px 4px rgba(200,215,255,.85), 0 0 40px 12px rgba(138,169,255,.35); }
@media (prefers-reduced-motion: reduce) { .hero-band { opacity: 1; transform: none; } }

/* Second page while the hero is up: skipped (no size, not painted) but its layout is kept for EXPLORE */
.page2-off { content-visibility: hidden; contain-intrinsic-size: none; }
@supports not (content-visibility: hidden) { .page2-off { display: none; } }
/* the techno-fest page while the hero is up: one layer, laid out just below the screen so it is drawn ahead of time */
.page2 { will-change: transform; }
.page2-warm { position: fixed; left: 0; right: 0; top: calc(100vh + 5rem); }
/* the drifting shards join once the page has landed: starting their canvas mid-switch held it for a tenth of a second */
.tf-sec canvas { transition: opacity .6s ease, visibility .6s; }
.page2-warm .tf-sec canvas { opacity: 0; visibility: hidden; transition: none; }

/* The section's one layout (sliding in, as its own page, sliding out): 5rem under the header whose short fade
   blends into the arena while it rises, so nothing about its backdrop changes when a switch ends */
.tf-sec.tf-full { padding-top: 5rem; -webkit-mask-image: none; mask-image: none; }   /* no full-screen mask: it was blended again on every frame of the switch */

/* Techno-fest section: no hard edge with the hero — its top dissolves into the 3D arena through a soft
   fade that is long while the section is just rising (the hero melts into dark steel) and tightens as it
   scrolls in. Words slide in from the sides. */
.tf-sec {
  --fade: 18vh;   /* fixed: an animated mask length repaints the whole section every frame */
  -webkit-mask-image: linear-gradient(180deg, transparent 0, rgba(0,0,0,.35) calc(var(--fade) * .45), #000 var(--fade));
  mask-image: linear-gradient(180deg, transparent 0, rgba(0,0,0,.35) calc(var(--fade) * .45), #000 var(--fade));
}
.tf-word {
  --q: clamp(0, calc(var(--p) * 2.3 - var(--i) * 0.09), 1);
  transform: translateX(calc((1 - var(--q)) * var(--from) * 38vw)) skewX(calc((1 - var(--q)) * var(--from) * -12deg));
  opacity: var(--q);
  will-change: transform, opacity;
}
.tf-kicker {
  --q: clamp(0, calc((var(--p) - 0.6) * 6), 1);
  /* opacity and transform only: an animated letter-spacing re-lays out the text on every frame of EXPLORE */
  opacity: var(--q); transform: translateY(calc((1 - var(--q)) * 18px)) scaleX(calc(1 + (1 - var(--q)) * 0.12));
}
.tf-stat {
  --q: clamp(0, calc((var(--p) - 0.72) * 8 - var(--k) * 0.3), 1);
  opacity: var(--q); transform: translateY(calc((1 - var(--q)) * 34px));
  /* chamfered Cybertron plate: the outer layer is the gold edge, the inner one the panel */
  background: linear-gradient(135deg, rgba(200,215,255,.75), rgba(138,169,255,.35) 60%, rgba(200,215,255,.5));
  padding: 1px;
  border-radius: 22px; overflow: hidden;
}
.tf-stat-in {
  background: linear-gradient(180deg, rgba(15,23,42,.96), rgba(3,7,18,.96));
  border-radius: 22px; overflow: hidden;
}
.tf-energon { background: linear-gradient(180deg, #ecfeff 0%, #a9c2ff 35%, #8aa9ff 60%, #0891b2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.tf-decepticon { background: linear-gradient(180deg, #ffe4e6 0%, #fca5a5 35%, #ef4444 60%, #b91c1c 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
/* click flash: a bright energon pulse ripples across the words, one after another */
.tf-emblem { transform: translate(-50%, -50%) scale(calc(0.75 + var(--p) * 0.35)) rotate(calc((1 - var(--p)) * -20deg)); will-change: transform; }
/* Every part that moves while EXPLORE (or the way back) assembles the headline sits on its own layer. The section has
   a fade mask, so a part painted into it would make the browser repaint the whole full-screen section on every
   frame of the switch, which on high-resolution screens is millions of pixels per frame. */
.tf-sec .tf-kicker, .tf-sec .tf-pl { will-change: transform, opacity; }
.tf-horizon { will-change: transform; }
.tf-metal { background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 45%, #94a3b8 60%, #e2e8f0 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.tf-gold { background: linear-gradient(180deg, #fff6b8 0%, #eef2fa 35%, #c2cce3 60%, #a6b2cf 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.tf-hex {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='100' viewBox='0 0 56 100'%3E%3Cpath d='M28 66L0 50V16L28 0l28 16v34L28 66zm0 0v34' fill='none' stroke='%23facc15' stroke-width='1'/%3E%3C/svg%3E");
  background-size: 56px 100px;
}

/* Click burst: a thin gold ring and energy sparks flying out from the pointer */
.click-burst { position: fixed; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 9999; }
.click-burst .cb-flash { position: absolute; left: -16px; top: -16px; width: 32px; height: 32px; border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.95) 0, rgba(255,236,180,.55) 30%, rgba(207,224,255,0) 70%);
  animation: cbFlash .35s ease-out forwards; }
/* each glint: the outer span flies out and falls a little, the inner star spins and twinkles */
.click-burst .cb-glint { position: absolute; left: 0; top: 0; animation: cbFly var(--t) cubic-bezier(.15,.7,.3,1) forwards; }
.click-burst .cb-glint i { position: absolute; left: calc(var(--s) / -2); top: calc(var(--s) / -2); width: var(--s); height: var(--s);
  background: var(--c); clip-path: polygon(50% 0, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 42%);
  filter: drop-shadow(0 0 4px var(--c)); animation: cbTwinkle var(--t) linear forwards; }
@keyframes cbFlash { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }
@keyframes cbFly { 0% { transform: translate(0, 0); } 100% { transform: translate(var(--dx), calc(var(--dy) + 14px)); } }
@keyframes cbTwinkle {
  0% { transform: scale(0) rotate(var(--r)); opacity: 1; } 18% { transform: scale(1.25) rotate(calc(var(--r) + 40deg)); opacity: 1; }
  40% { transform: scale(.7) rotate(calc(var(--r) + 80deg)); opacity: .8; } 60% { transform: scale(1.05) rotate(calc(var(--r) + 120deg)); opacity: 1; }
  100% { transform: scale(0) rotate(calc(var(--r) + 180deg)); opacity: 0; } }


/* Header: transparent at the top, dark glass once scrolled (solid on weak GPUs: no blur over the 3D canvas) */
/* The bar is a layer that slides down from the top edge of the window (and back up when it goes). */
.site-header::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  /* nearly opaque instead of a backdrop blur: the 3D scene behind redraws every frame, so a blur would be redone every frame */
  background-color: rgba(3,7,18,.93); border-bottom: 1px solid rgba(51,65,85,.6); box-shadow: 0 8px 24px rgba(0,0,0,.35);
  transform: translateY(-102%); transition: transform .55s cubic-bezier(.22,.8,.24,1); }
.site-header.hdr-solid::before { transform: translateY(0); }
@media (prefers-reduced-motion: reduce) { .site-header::before { transition: none; } }

/* Audio pill equaliser bars */
.eq-bar { transform-origin: bottom; animation: eqBar 0.9s ease-in-out infinite alternate; }
@keyframes eqBar { from { transform: scaleY(0.35); } to { transform: scaleY(1); } }

/* Weaker GPUs: drop effects that force full repaints while things animate over the 3D canvas. */
/* Low tier: the techno-fest top fade stays a fixed length (no mask repaint on every scroll frame),
   glows lose their blur filters, the pass deck dims with opacity instead of a filter, and the
   certificate hologram skips its drop-shadow, flicker and glass blur. */
.tier-low .tf-sec { --fade: 24vh; }
.tier-low .tf-hz-line { filter: none; stroke-width: 2.6; }
.tier-low .tf-hz-core { box-shadow: 0 0 10px 3px rgba(200,215,255,.7); }
.tier-low .pass-card { filter: none !important; transition: transform .4s cubic-bezier(.2,.8,.2,1), opacity .3s ease; }
.tier-low .cert-spark { display: none; }
.tier-low .backdrop-blur-sm { -webkit-backdrop-filter: none; backdrop-filter: none; }
.tier-low .pv-vault, .tier-low .cert-scan { animation: none; }
.tier-low .prize-trophy, .tier-mid .prize-trophy { filter: none; }
.tier-low .blur-2xl, .tier-low .blur-3xl, .tier-mid .blur-2xl, .tier-mid .blur-3xl { display: none; }
.tier-low .prize-mote { display: none; }
/* (the entry screen's floating dots stay on every tier: 26 small transform/opacity layers cost next to nothing) */
.tier-low .lift-card::after { display: none; }
/* Weak devices: no live background blur anywhere (it re-blurs everything behind it on every scroll frame), and
   the purely decorative endless loops (glows, scan lines, cipher flicker, spinning dials, the footer bulb and T)
   hold still. Moving content (ticker, gallery, sponsor convoy) and cues keep running. */
.tier-low .mp-plate { -webkit-backdrop-filter: none; backdrop-filter: none; }
.tier-low .guest-scan, .tier-low .hud-scan { display: none; }
.tier-low .guest-lock-b, .tier-low .pv-beam, .tier-low .prize-glow, .tier-low .prize-in .tr-3d,
.tier-low .intel-ticks, .tier-low .intel-inner, .tier-low .fb-glass, .tier-low .fb-fil, .tier-low .fb-rays,
.tier-low .ft-t-wl, .tier-low .ft-t-wr, .tier-low .ft-t-st, .tier-low .ft-t-core, .tier-low .ft-t-edge, .tier-low .ft-t-spark,
.tier-low .hud-live { animation: none !important; }

@media (prefers-reduced-motion: reduce) {
  .hero-in, .hud-in, .hud-bar, .hud-flash, .hud-panel-in, .hud-scan,
  .gate-grid, .gate-beam, .gate-ring, .gate-ring-rev, .gate-sheen,
  .gate-rise, .emblem-in, .scene-in, .fade-in,
  .prize-glow, .prize-mote, .prize-sweep, .prize-rise, .prize-plus-on, .prize-heading-sweep,
  .tr-3d, .tr-cup, .tr-base, .tr-stem, .tr-hL, .tr-hR, .tr-star, .tr-sparks, .eq-bar { animation: none !important; }
  .click-burst { display: none; }
  .pv-vault, .pv-conduit i { animation: none; }
  .prize-trophy, .prize-rise, .prize-plus, .tr-cup, .tr-base, .tr-stem, .tr-hL, .tr-hR, .tr-star { opacity: 1 !important; transform: none !important; }
  .tr-sparks { display: none; }
  .lift-card:hover, .stat-tile:hover { transform: none; }
  .gate-mote, .gate-sheen { display: none; }
  .hud-flash { opacity: 0; }
  .gate-emblem, .gate-emblem:hover, .gate-emblem:active { transform: none; }
}
`;

/* ===================== COUNTDOWN ===================== */
// Its own component so the per-second tick re-renders only these digits, not the whole page.
const computeLeft = () => {
  const diff = EVENT_DATE.getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60
  };
};

function RollDigit({ d }: { d: number }) {
  return (
    <span className="cd-digit" aria-hidden="true">
      <span className="cd-strip" style={{ transform: `translateY(${-d * 10}%)` }}>
        {'0123456789'.split('').map((c) => <span key={c}>{c}</span>)}
      </span>
    </span>
  );
}

function Countdown() {
  const [timeLeft, setTimeLeft] = useState(computeLeft);
  useEffect(() => {
    const id = setInterval(() => setTimeLeft(computeLeft()), 1000);
    return () => clearInterval(id);
  }, []);
  // Plain, widely tracked white figures separated by colons, labels underneath.
  return (
    <div className="pt-4 mx-auto pointer-events-auto flex items-start justify-center gap-3 sm:gap-6 text-white" style={{ textShadow: '0 2px 18px rgba(0,0,0,.65)' }}>
      {[
        { label: 'DAYS', val: timeLeft.days },
        { label: 'HOURS', val: timeLeft.hours },
        { label: 'MINUTES', val: timeLeft.minutes },
        { label: 'SECONDS', val: timeLeft.seconds }
      ].map((item, i) => (
        <React.Fragment key={item.label}>
          {i > 0 && (
            <span className="font-sans font-semibold leading-none text-slate-300/80" style={{ fontSize: 'clamp(1.6rem, min(5.5vw, 6.4vh), 3.25rem)' }}>:</span>
          )}
          <div className={`cd-u cd-u${i} flex flex-col items-center`}>
            {/* each figure rolls to its next value, like a doomsday clock's drums turning */}
            <span className="cd-num font-sans font-semibold leading-none tabular-nums" style={{ fontSize: 'clamp(1.6rem, min(5.5vw, 6.4vh), 3.25rem)' }} aria-label={String(item.val)}>
              {String(item.val).padStart(2, '0').split('').map((c, k, all) => <RollDigit key={all.length - k} d={+c} />)}
            </span>
            <span className="cd-l mt-3 font-sans font-bold text-[9px] sm:text-xs" style={{ letterSpacing: '0.3em', marginRight: '-0.3em' }}>
              {item.label}
            </span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

/* The techno-fest page's sections take no props that change when the page switches (hero <-> techno-fest), so they
   are memoised: the switch re-renders the app, and re-rendering every section with it made the frame where the glide
   lands take long enough to stutter on big screens. */
const PrizePoolSectionMemo = React.memo(PrizePoolSection as React.ComponentType<any>) as React.ComponentType<any>;
const TimelineSectionMemo = React.memo(TimelineSection as React.ComponentType<any>) as React.ComponentType<any>;
const GuestsSectionMemo = React.memo(GuestsSection as React.ComponentType<any>) as React.ComponentType<any>;
const SponsorsSectionMemo = React.memo(SponsorsSection as React.ComponentType<any>) as React.ComponentType<any>;
const GallerySectionMemo = React.memo(GallerySection as React.ComponentType<any>) as React.ComponentType<any>;
const FaqSectionMemo = React.memo(FaqSection as React.ComponentType<any>) as React.ComponentType<any>;
const ContactSectionMemo = React.memo(ContactSection as React.ComponentType<any>) as React.ComponentType<any>;
const TechnoFestSectionMemo = React.memo(TechnoFestSection as React.ComponentType<any>) as React.ComponentType<any>;
const FactTapeMemo = React.memo(FactTape as React.ComponentType<any>) as React.ComponentType<any>;

/* ===================== SUB-PAGES (certificate, my pass) ===================== */
// Each lives at its own hash so Back/Forward and shared links work.
type SubPage = 'certificate' | 'mypass' | 'food' | null;
const subPageFromHash = (): SubPage => {
  const h = window.location.hash;
  if (h.startsWith('#certificate')) return 'certificate';
  if (h === '#food') return 'food';
  if (h === '#mypass') return 'mypass';
  return null;
};
// Leader pages have their own address too (#supernova …), so Back / Forward and shared links reach them.
const heroFromHash = (): string | null => {
  const k = window.location.hash.slice(1).toLowerCase();
  return HEROES.some((h) => h.key === k) ? k : null;
};

// Every event across the four arenas, for certificate titles.
const ALL_EVENTS = HEROES.flatMap((h) => h.events.map((ev) => ({ ...ev, heroName: h.name, theme: h.theme })));

// Certificates unlock once the fest is over: Feb 13, 2027, 12:00 AM India time, the same moment for every
// visitor whatever their time zone (the server enforces the same date). On the dev server, add ?certdemo
// to the URL to preview them early.
const CERTIFICATES_OPEN = new Date('2027-02-13T00:00:00+05:30');
const certificatesOpen = () =>
  (import.meta.env.DEV && new URLSearchParams(window.location.search).has('certdemo')) || Date.now() >= CERTIFICATES_OPEN.getTime();

const loadImage = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = src;
});

// The built-in certificate (used for an event with no uploaded design), on a 2000×1414 canvas (A4 landscape
// ratio). Like the uploaded designs, it prints only the participant's name.
async function drawCertificate(name: string) {
  const W = 2000, H = 1414;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  await Promise.all([
    "900 120px 'Bai Jamjuree'", "700 40px 'Bai Jamjuree'", "400 40px 'Bai Jamjuree'", "700 40px 'Bai Jamjuree'", "600 30px 'Bai Jamjuree'"
  ].map((f) => document.fonts?.load(f).catch(() => undefined)));
  const [logo, kpr, acmw, nexora] = await Promise.all(
    ['assets/cosmos-mark.webp', 'assets/kpr-hd.png', 'assets/acmw.png', 'assets/nexora.png'].map((f) => loadImage(BASE + f))
  );
  const stretch = (v: 'expanded' | 'normal') => { g.fontStretch = v; };
  const spaced = (px: number) => { g.letterSpacing = `${px}px`; };
  // Shrinks a font size until the text fits the given width.
  const fit = (text: string, weight: number, family: string, start: number, min: number, maxW: number) => {
    let size = start;
    g.font = `${weight} ${size}px ${family}`;
    while (g.measureText(text).width > maxW && size > min) {
      size -= 2;
      g.font = `${weight} ${size}px ${family}`;
    }
  };

  // Background: deep navy with a warm glow behind the name.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a1226');
  bg.addColorStop(1, '#03060f');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, 900);
  glow.addColorStop(0, 'rgba(200,215,255,0.16)');
  glow.addColorStop(1, 'rgba(200,215,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // Double gold frame with corner brackets.
  g.strokeStyle = '#c2cce3';
  g.lineWidth = 6;
  g.strokeRect(50, 50, W - 100, H - 100);
  g.strokeStyle = 'rgba(200,215,255,0.45)';
  g.lineWidth = 2;
  g.strokeRect(74, 74, W - 148, H - 148);
  g.strokeStyle = '#c2cce3';
  g.lineWidth = 6;
  ([[50, 50, 1, 1], [W - 50, 50, -1, 1], [50, H - 50, 1, -1], [W - 50, H - 50, -1, -1]] as const).forEach(([x, y, sx, sy]) => {
    g.beginPath();
    g.moveTo(x + sx * 110, y + sy * 26);
    g.lineTo(x + sx * 26, y + sy * 26);
    g.lineTo(x + sx * 26, y + sy * 110);
    g.stroke();
  });

  // Header logos: fest insignia left, KPR right.
  if (logo) g.drawImage(logo, 150, 120, 170, 170);
  if (kpr) {
    const h = 130, w = (kpr.naturalWidth / kpr.naturalHeight) * h;
    g.drawImage(kpr, W - 150 - w, 140, w, h);
  }

  // Wordmark: white COSMOS, gold '27.
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  stretch('expanded');
  spaced(4);
  g.font = "900 96px 'Bai Jamjuree', sans-serif";
  const word = 'COSMOS ', year = "'27";
  const ww = g.measureText(word).width, yw = g.measureText(year).width;
  const x0 = W / 2 - (ww + yw) / 2;
  g.fillStyle = '#e2e8f0';
  g.fillText(word, x0, 260);
  g.fillStyle = '#c2cce3';
  g.fillText(year, x0 + ww, 260);
  g.textAlign = 'center';
  stretch('normal');
  spaced(14);
  g.font = "600 26px 'Bai Jamjuree', monospace";
  g.fillStyle = '#94a3b8';
  g.fillText('NATIONAL LEVEL TECHNO FEST', W / 2, 320);

  // Title
  spaced(18);
  g.font = "700 46px 'Bai Jamjuree', sans-serif";
  g.fillStyle = '#c2cce3';
  g.fillText('CERTIFICATE OF PARTICIPATION', W / 2, 450);
  g.strokeStyle = 'rgba(200,215,255,0.5)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(W / 2 - 330, 485); g.lineTo(W / 2 + 330, 485); g.stroke();

  spaced(2);
  g.font = "400 34px 'Bai Jamjuree', sans-serif";
  g.fillStyle = '#cbd5e1';
  g.fillText('This is to certify that', W / 2, 570);

  // Name, shrunk to fit long names.
  stretch('expanded');
  spaced(3);
  fit(name, 700, "'Bai Jamjuree', sans-serif", 110, 48, W - 420);
  g.fillStyle = '#ffffff';
  g.fillText(name, W / 2, 700);
  stretch('normal');
  g.strokeStyle = 'rgba(148,163,184,0.5)';
  g.beginPath(); g.moveTo(W / 2 - 520, 740); g.lineTo(W / 2 + 520, 740); g.stroke();

  spaced(1);
  g.font = "400 34px 'Bai Jamjuree', sans-serif";
  g.fillStyle = '#cbd5e1';
  g.fillText("has participated in COSMOS'27, the National Level Techno Fest held at KPR Institute of", W / 2, 860);
  g.fillText('Engineering and Technology, Coimbatore, on 11 – 12 February 2027.', W / 2, 912);

  // Signature lines
  spaced(6);
  g.font = "600 24px 'Bai Jamjuree', monospace";
  g.fillStyle = '#94a3b8';
  g.strokeStyle = 'rgba(148,163,184,0.6)';
  ([[W * 0.22, 'FACULTY COORDINATOR'], [W * 0.78, 'PRINCIPAL']] as const).forEach(([sx, label]) => {
    g.beginPath(); g.moveTo(sx - 200, 1190); g.lineTo(sx + 200, 1190); g.stroke();
    g.fillText(label, sx, 1232);
  });

  // Sponsors, bottom centre
  spaced(10);
  g.font = "600 20px 'Bai Jamjuree', monospace";
  g.fillStyle = '#a9c2ff';
  g.fillText('PRESENTED BY', W / 2, 1185);
  const sh = 64;
  const aw = acmw ? (acmw.naturalWidth / acmw.naturalHeight) * sh : 0;
  const nw = nexora ? (nexora.naturalWidth / nexora.naturalHeight) * sh : 0;
  const gap = acmw && nexora ? 40 : 0;
  let lx = W / 2 - (aw + gap + nw) / 2;
  if (acmw) { g.drawImage(acmw, lx, 1210, aw, sh); lx += aw + gap; }
  if (nexora) g.drawImage(nexora, lx, 1210, nw, sh);
  spaced(0);
  return cv;
}

const DemoNote = ({ children }: { children: React.ReactNode }) => (
  <p className="max-w-xl mx-auto mt-6 rounded-xl border border-dashed border-slate-700 bg-slate-950/70 px-4 py-3 text-[11px] font-mono text-slate-400 text-center">
    DEMO · {children}
  </p>
);

type CertResult = { eventId: string; title: string; arena: string; url: string; pdf: string; file: string };

// Certificate page backdrop — "Autobot records": a blueprint grid, a projector beam rising from below
// and HUD corner brackets. Fixed behind the page content (and over the 3D scene). The certificate itself
// is CertFrame, which holds the page content.
function CertBackdrop() {
  useEffect(() => {
    sceneGate.page = true;
    return () => { sceneGate.page = false; };
  }, []);
  // the universe shows through; only a soft gold-and-violet light gathers behind the certificate
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_45%,rgba(245,185,66,.10)_0%,rgba(168,116,255,.08)_45%,transparent_75%)]" />
    </div>
  );
}

// The page content sits on a starlit certificate: a soft gold-to-violet edge, a fine inner rule and a signature /
// seal row at the foot. On entry it unfolds from its centre (a bright line opens sideways, then the sheet opens up
// and down), a few stars spark around its edge, and the content rises in after it.
function CertFrame({ children }: { children: React.ReactNode }) {
  const signature = (d: string, role: string) => (
    <div className="flex-1 min-w-0 max-w-[13rem] text-center">
      <svg viewBox="0 0 200 40" className="w-full h-8 sm:h-10 lg:h-7" fill="none" aria-hidden="true">
        <path d={d} stroke="rgba(230,236,250,.8)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <div className="h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      <p className="mt-1.5 text-[9px] sm:text-[10px] font-semibold tracking-[0.25em] text-slate-300">{role}</p>
    </div>
  );
  return (
    <div className="cert-plate relative mt-6 lg:mt-0">
      <div className="cert-plate-in relative overflow-hidden px-5 sm:px-12 lg:px-16 pt-10 sm:pt-12 lg:pt-7 pb-8 sm:pb-10 lg:pb-5">
        {[['8%', '0%'], ['92%', '12%'], ['100%', '70%'], ['4%', '100%'], ['60%', '100%']].map(([l, t], i) => (
          <span key={i} className="cert-spark" style={{ left: l, top: t, animationDelay: `${0.5 + i * 0.12}s` }} aria-hidden="true" />
        ))}
        <div className="relative">{children}</div>
        {/* Signatures and the seal, like the foot of a printed certificate */}
        <div className="cert-in relative mt-8 sm:mt-10 lg:mt-5 flex items-end justify-between gap-3 sm:gap-8" style={{ animationDelay: '.7s' }} aria-hidden="true">
          {signature('M10 30 C30 8 45 34 62 18 S92 10 104 24 S140 28 150 14 S180 20 190 26', 'FEST CONVENOR')}
          <div className="relative shrink-0 w-20 h-20 sm:w-24 sm:h-24 lg:w-16 lg:h-16 rounded-full border-2 border-[#ffd35a]/70 shadow-[0_0_24px_rgba(255,200,80,.25)] flex items-center justify-center">
            <span className="absolute inset-1.5 rounded-full border border-dashed border-[#ffd35a]/40" />
            <img src={BASE + 'assets/cosmos-mark.webp'} alt="" className="w-11 h-11 sm:w-14 sm:h-14 lg:w-10 lg:h-10 object-contain opacity-80" />
          </div>
          {signature('M12 26 C26 12 40 30 56 20 S80 6 98 22 C110 32 128 10 146 20 S176 28 188 16', 'PRINCIPAL · KPRIET')}
        </div>
      </div>
    </div>
  );
}

function CertificatePage({ profile, onMyPass }: { profile: Profile | null; onMyPass: () => void }) {
  const [optimusId, setOptimusId] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<null | 'locked' | 'none'>(null);
  // missed = booked events the person was never scanned at: no certificate, and the page says so.
  const [results, setResults] = useState<{ name: string; id: string; certs: CertResult[]; missed: { id: string; title: string; arena: string }[]; allPdf: string | null } | null>(null);
  const [onResults, setOnResults] = useState(false);
  // Details checked by the server, waiting for the feedback form before the certificates are issued.
  const [pending, setPending] = useState<CertificateClaim | null>(null);
  const [fb, setFb] = useState<Omit<FeedbackAnswers, 'recommend'> & { recommend: FeedbackAnswers['recommend'] | '' }>(
    { rating: 0, bestEvent: '', liked: '', improve: '', recommend: '' });

  useEffect(() => () => {
    results?.certs.forEach((c) => { URL.revokeObjectURL(c.url); URL.revokeObjectURL(c.pdf); });
    if (results?.allPdf) URL.revokeObjectURL(results.allPdf);
  }, [results]);
  // The results view is its own history entry (#certificate/results): Back returns to the form.
  useEffect(() => {
    if (window.location.hash === '#certificate/results') history.replaceState(null, '', '#certificate');
    // Results stay in memory, so Back shows the form and Forward shows them again.
    const onPop = () => setOnResults(window.location.hash === '#certificate/results');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  type CertEvent = { id: string; title: string; heroName: string };
  type Tpl = { img: HTMLImageElement; layout: CertLayout } | null;
  const find = (eid: string) => ALL_EVENTS.find((ev) => ev.id === eid);

  // Draws every certificate (the event's uploaded design, or the built-in one) and makes the PDFs.
  const render = async (id: string, nm: string, events: CertEvent[], tpls: Tpl[], missed: { id: string; title: string; arena: string }[] = []) => {
    try {
      const certs: CertResult[] = [];
      const pages: CertPage[] = [];
      for (let i = 0; i < events.length; i++) {
        const ev = events[i], t = tpls[i];
        const cv = t ? await drawOnTemplate(t.img, t.layout, { name: nm }) : await drawCertificate(nm);
        // Encoded once: the preview image, this event's PDF and the all-in-one PDF share the bytes.
        const page = await certificatePage(cv);
        pages.push(page);
        const url = URL.createObjectURL(new Blob([page.jpeg], { type: 'image/jpeg' }));
        const pdf = URL.createObjectURL(certificatesPdf([page], `COSMOS27 - ${ev.title} - ${nm}`));
        certs.push({ eventId: ev.id, title: ev.title, arena: ev.heroName, url, pdf, file: `COSMOS27-${id}-${ev.id}.pdf` });
      }
      const allPdf = pages.length > 1 ? URL.createObjectURL(certificatesPdf(pages, `COSMOS27 certificates - ${nm}`)) : null;
      setResults({ name: nm, id, certs, missed, allPdf });
      setOnResults(true);
      history.pushState(null, '', '#certificate/results');
      window.scrollTo({ top: 0 });
    } catch {
      notify('Sorry, the certificates could not be created on this browser. Please try another browser.');
    }
  };

  // A claim the server has cleared (details verified, feedback sent): fetch each event's design and draw.
  const issue = async (claim: CertificateClaim) => {
    // Titles as shown on the site (admin edits included), falling back to the server's.
    const events = claim.events.map((e) => {
      const ev = find(e.event_id);
      return { id: e.event_id, title: ev?.title ?? e.title.toUpperCase(), heroName: ev?.heroName ?? '' };
    });
    if (!events.length) {
      setNotice('none');
      return;
    }
    const tpls = await Promise.all(events.map((ev) => fetchCertificateTemplate(ev.id)
      .then(async (t) => (t?.image ? { img: await loadImg(t.image), layout: cleanLayout(t.layout) } : null))
      .catch(() => null)));
    await render(claim.optimus_id, claim.name, events, tpls);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!certificatesOpen()) {
      setNotice('locked');
      return;
    }
    const id = optimusId.trim().toUpperCase();
    const nm = normalizeName(name);
    if (!isOptimusId(id)) {
      notify('Please enter a valid Cosmos ID, e.g. COS27-4821.');
      return;
    }
    if (!nm) {
      notify('Please enter your full name.');
      return;
    }
    if (!isCapsName(nm)) {
      notify('Name must be in CAPITAL LETTERS only (for example: JOSEPH VIJAY).');
      return;
    }
    if (BACKEND_ENABLED) {
      // The server checks the ID and name belong to the same person and which passes they hold. Certificates
      // come after the feedback form.
      setBusy(true);
      try {
        const claim = await claimCertificates(id, nm);
        if (!claim.passes.length) setNotice('none');
        else if (!claim.feedback_done) {
          setPending(claim);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else await issue(claim);
      } catch (err) {
        notify(backendError(err));
      } finally {
        setBusy(false);
      }
      return;
    }
    const owner = findProfile(id);
    if (owner && owner.name !== nm) {
      notify('This name does not match the name registered for this Cosmos ID.');
      return;
    }
    const attended = attendedEvents(id).map(find).filter((ev): ev is (typeof ALL_EVENTS)[number] => !!ev);
    if (!attended.length) {
      setNotice('none');
      return;
    }
    setBusy(true);
    await render(id, nm, attended, attended.map(() => null));
    setBusy(false);
  };

  const feedbackComplete = !!fb.rating && !!fb.bestEvent && !!fb.liked.trim() && !!fb.improve.trim() && !!fb.recommend;

  const sendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    // Every question must be answered before the certificates are made (the server checks the same).
    if (!fb.rating) { notify('Please rate COSMOS\'27 from 1 to 5 stars.'); return; }
    if (!fb.bestEvent) { notify('Please pick your favourite event.'); return; }
    if (!fb.liked.trim()) { notify('Please tell us what you liked most.'); return; }
    if (!fb.improve.trim()) { notify('Please tell us what we can do better.'); return; }
    if (!fb.recommend) { notify('Please say whether you would recommend COSMOS to a friend.'); return; }
    setBusy(true);
    try {
      const claim = await submitFeedback(pending.optimus_id, pending.name, { ...fb, liked: fb.liked.trim(), improve: fb.improve.trim(), recommend: fb.recommend });
      setPending(null);
      await issue(claim);
    } catch (err) {
      notify(backendError(err));
    } finally {
      setBusy(false);
    }
  };

  if (results && onResults) {
    return (
      <section className="min-h-[calc(100vh-5rem)] px-4 sm:px-6 lg:px-8 pt-8 pb-28 sm:py-14 max-w-6xl mx-auto">
        <CertBackdrop />
        <div className="text-center max-w-2xl mx-auto mt-8 mb-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-mono font-bold border bg-amber-500/80 text-white border-amber-300">
            <Award className="w-3.5 h-3.5" /> {BACKEND_ENABLED ? 'DETAILS VERIFIED' : 'ATTENDANCE VERIFIED'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight uppercase bg-clip-text text-transparent bg-gradient-to-r from-white via-cyan-200 to-cyan-400">
            Your Certificates
          </h1>
          <p className="text-slate-300 text-sm sm:text-base">
            <span className="font-bold text-white">{results.name}</span> · <span className="font-mono">{results.id}</span> · {results.certs.length} certificate{results.certs.length === 1 ? '' : 's'}
          </p>
          {results.allPdf && (
            <a
              href={results.allPdf}
              download={`COSMOS27-${results.id}-certificates.pdf`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black text-[11px] font-black tracking-widest"
            >
              <Download className="w-4 h-4" /> DOWNLOAD ALL ({results.certs.length}) AS ONE PDF
            </a>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {results.certs.map((c) => (
            <div key={c.eventId} className="rounded-3xl tf-plate bg-slate-900/90 border border-slate-800 p-4 sm:p-5 space-y-4">
              <img src={c.url} alt={`Certificate for ${c.title}`} className="w-full rounded-xl border border-slate-800" />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-black tracking-wide text-white truncate">{c.title}</p>
                  <p className="text-[11px] font-mono tracking-widest text-slate-400">{c.arena} ARENA</p>
                </div>
                <a
                  href={c.pdf}
                  download={c.file}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black text-[11px] font-black tracking-widest"
                >
                  <Download className="w-4 h-4" /> DOWNLOAD PDF
                </a>
              </div>
            </div>
          ))}
          {results.missed.map((m) => (
            <div key={m.id} className="rounded-3xl tf-plate bg-slate-900/70 border border-rose-500/30 p-5 flex items-center gap-4">
              <div className="shrink-0 w-12 h-12 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-rose-300 flex items-center justify-center"><X className="w-6 h-6" /></div>
              <div className="min-w-0">
                <p className="text-sm font-black tracking-wide text-white truncate">{m.title}</p>
                <p className="text-[11px] font-mono tracking-widest text-slate-400">{m.arena} ARENA</p>
                <p className="mt-1 text-sm text-rose-300">You didn't attend this event, so no certificate can be issued.</p>
              </div>
            </div>
          ))}
        </div>
        {IDENTITY_DEMO && !BACKEND_ENABLED && <DemoNote>Attendance shown here is sample data until the QR attendance backend is connected.</DemoNote>}
      </section>
    );
  }

  return (
    <section className="min-h-[calc(100vh-5rem)] px-4 sm:px-6 lg:px-8 pt-8 pb-28 sm:py-14 lg:py-2 lg:min-h-[calc(100dvh-5rem)] lg:flex lg:flex-col lg:justify-center max-w-5xl mx-auto">
      <CertBackdrop />

      <CertFrame>
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10 lg:mb-5 space-y-3 lg:space-y-2">
        {/* same label as FEST PASSES: gold hazard hatches either side */}
        <div className="cert-in inline-flex items-center gap-3 sm:gap-4" style={{ animationDelay: '.32s' }}>
          <span className="pass-hatch" style={{ ['--c' as string]: '#c2cce3' }} aria-hidden="true" />
          <span className="lead-label text-xs sm:text-sm">Participation certificate</span>
          <span className="pass-hatch lead-hatch-r" style={{ ['--c' as string]: '#c2cce3' }} aria-hidden="true" />
        </div>
        <h1 className="cert-in text-4xl sm:text-6xl lg:text-5xl font-black tracking-tight uppercase bg-clip-text text-transparent bg-gradient-to-r from-white via-cyan-200 to-cyan-400" style={{ animationDelay: '.4s' }}>
          {pending ? 'Quick Feedback' : 'Get Your Certificate'}
        </h1>
        <p className="cert-in text-slate-300 text-sm sm:text-base" style={{ animationDelay: '.48s' }}>
          {pending
            ? 'Your details are verified. Tell us how COSMOS\'27 went, and your certificates are ready as PDFs right after.'
            : 'Enter your Cosmos ID and your full name, exactly as registered. After a short feedback form you get a PDF certificate for every event of your pass.'}
        </p>
      </div>

      {pending ? (
      <form onSubmit={sendFeedback} noValidate className="max-w-xl mx-auto rounded-3xl tf-plate bg-slate-950/85 border border-cyan-400/30 shadow-[0_30px_80px_-30px_rgba(138,169,255,.35)] p-6 sm:p-8 space-y-5">
        <div className="p-4 rounded-2xl tf-plate tf-plate-sm bg-slate-950 border border-emerald-500/40 text-center">
          <p className="text-[10px] font-mono tracking-widest text-emerald-400">VERIFIED PARTICIPANT</p>
          <p className="text-lg font-black tracking-wide text-white">{pending.name}</p>
          <p className="text-xs font-mono text-amber-300">{pending.optimus_id} · {pending.passes.map((p) => PASSES.find((x) => x.id === p)?.name ?? p).join(' + ')}</p>
        </div>
        <fieldset>
          <legend className="text-xs font-mono font-bold tracking-widest text-slate-400 mb-1.5">OVERALL, HOW WAS COSMOS'27? <span className="text-rose-400">*</span></legend>
          <div className="flex gap-2" role="radiogroup">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={fb.rating === n}
                aria-label={`${n} star${n === 1 ? '' : 's'}`}
                onClick={() => setFb((f) => ({ ...f, rating: n }))}
                className={`flex-1 py-2.5 rounded-xl border text-2xl leading-none ${n <= fb.rating ? 'border-amber-400/70 bg-amber-400/15 text-amber-300' : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400'}`}
              >
                ★
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="fb-best" className="text-xs font-mono font-bold tracking-widest text-slate-400 block mb-1.5">FAVOURITE EVENT <span className="text-rose-400">*</span></label>
          <select
            id="fb-best"
            value={fb.bestEvent}
            onChange={(e) => setFb((f) => ({ ...f, bestEvent: e.target.value }))}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400"
          >
            <option value="" disabled>Choose an event</option>
            {ALL_EVENTS.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="fb-liked" className="text-xs font-mono font-bold tracking-widest text-slate-400 block mb-1.5">WHAT DID YOU LIKE MOST? <span className="text-rose-400">*</span></label>
          <textarea id="fb-liked" rows={3} maxLength={1000} required value={fb.liked} onChange={(e) => setFb((f) => ({ ...f, liked: e.target.value }))}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400" />
        </div>
        <div>
          <label htmlFor="fb-improve" className="text-xs font-mono font-bold tracking-widest text-slate-400 block mb-1.5">WHAT CAN WE DO BETTER? <span className="text-rose-400">*</span></label>
          <textarea id="fb-improve" rows={3} maxLength={1000} required value={fb.improve} onChange={(e) => setFb((f) => ({ ...f, improve: e.target.value }))}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400" />
        </div>
        <fieldset>
          <legend className="text-xs font-mono font-bold tracking-widest text-slate-400 mb-1.5">WOULD YOU RECOMMEND COSMOS TO A FRIEND? <span className="text-rose-400">*</span></legend>
          <div className="grid grid-cols-3 gap-2">
            {(['yes', 'maybe', 'no'] as const).map((v) => (
              <label key={v} className={`text-center py-2.5 rounded-xl border text-xs font-mono font-bold tracking-widest cursor-pointer ${fb.recommend === v ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200' : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'}`}>
                <input type="radio" name="fb-recommend" value={v} checked={fb.recommend === v} onChange={() => setFb((f) => ({ ...f, recommend: v }))} className="sr-only" />
                {v.toUpperCase()}
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="submit"
          disabled={busy || !feedbackComplete}
          className="w-full py-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 hover:from-amber-300 hover:to-yellow-400 text-black text-xs font-black tracking-widest flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Award className="w-4 h-4" /> {busy ? 'CREATING CERTIFICATES…' : feedbackComplete ? 'SUBMIT & GET CERTIFICATES' : 'ANSWER ALL QUESTIONS TO CONTINUE'}
        </button>
        <button type="button" onClick={() => setPending(null)} disabled={busy} className="w-full text-xs font-mono text-slate-400 hover:text-white">
          Not you? Change the details
        </button>
      </form>
      ) : (
      <form onSubmit={submit} noValidate className="cert-in max-w-xl lg:max-w-2xl mx-auto rounded-3xl tf-plate bg-slate-950/85 border border-cyan-400/30 shadow-[0_30px_80px_-30px_rgba(138,169,255,.35)] p-6 sm:p-8 lg:p-5 space-y-5 lg:space-y-4" style={{ animationDelay: '.56s' }}>
        <div className="grid gap-5 lg:gap-4 lg:grid-cols-2">
        <div>
          <label htmlFor="cert-id" className="text-xs font-mono font-bold tracking-widest text-slate-400 block mb-1.5">COSMOS ID</label>
          <input
            id="cert-id"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. COS27-4821"
            autoCapitalize="characters"
            value={optimusId}
            onChange={(e) => setOptimusId(e.target.value.toUpperCase())}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono tracking-wider focus:outline-none focus:border-cyan-400"
          />
        </div>
        <div>
          <label htmlFor="cert-name" className="text-xs font-mono font-bold tracking-widest text-slate-400 block mb-1.5">FULL NAME</label>
          <input
            id="cert-name"
            type="text"
            autoComplete="name"
            placeholder="e.g. JOSEPH VIJAY"
            value={name}
            onChange={(e) => setName(capsName(e))}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm tracking-wide focus:outline-none focus:border-cyan-400"
          />
        </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="tfb tfb-gold w-full py-4 lg:py-3.5 text-xs tracking-[0.2em] disabled:opacity-60"
        >
          <Award className="w-4 h-4" /> {busy ? 'CREATING CERTIFICATES…' : 'GET CERTIFICATE'}
        </button>
        {notice === 'locked' && (
          <Note tone="warn" title="Certificates open after the event">Participate in COSMOS'27 on Feb 11 – 12, 2027, then come back here after the fest to get your certificate.</Note>
        )}
        {notice === 'none' && (
          <Note title={BACKEND_ENABLED ? 'No pass found' : 'No attendance found'}>
            {BACKEND_ENABLED
              ? 'This Cosmos ID has no registered pass, so there are no certificates. Contact the organisers if this looks wrong.'
              : 'Certificates are issued only for events where your QR was scanned. Contact the organisers if this looks wrong.'}
          </Note>
        )}
      </form>
      )}
      </CertFrame>
    </section>
  );
}

// Gate check-in per day and every booked event with its attendance, in the fest's own colours:
// energon green once you are in, amber while you are still to be scanned.
function PassStatus({ data }: { data: MyPassData | null }) {
  if (!data) return <p className="text-xs font-mono text-slate-500">Loading your bookings…</p>;
  if (!data.passes.length) {
    return <p className="text-sm text-slate-300">You have not registered for a pass yet. Pick one in <span className="font-bold text-white">FEST PASSES</span> to book your events.</p>;
  }
  const days = [...new Set(data.events.map((e) => e.day))].sort();
  return (
    <div className="bk">
      {days.map((day) => (
        <section key={day}>
          <h3>Day {day + 1}, {FEST_DAYS[day]}<span className={data.entryDays.includes(day) ? 'is-in' : ''}>{data.entryDays.includes(day) ? 'Checked in' : 'Not checked in'}</span></h3>
          <ul>
            {data.events.filter((e) => e.day === day).map((e) => (
              <li key={e.eventId}>{eventTitle(e.eventId)}{e.attended && <span><CheckCircle className="w-3.5 h-3.5" aria-hidden="true" /> Attended</span>}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}


// The Google "G" in its own colours, on a small white chamfered badge, for the sign-in key.
const GoogleMark = () => (
  <span className="g-badge" aria-hidden="true">
    <svg viewBox="0 0 48 48" className="w-[18px] h-[18px]">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  </span>
);

function MyPassPage({ profile, onProfile, authUser, authReady }: {
  profile: Profile | null; onProfile: (p: Profile | null) => void;
  authUser: AuthUser | null; authReady: boolean;
}) {
  const [form, setForm] = useState({ name: '', initial: '', email: '', phone: '', college: '' });
  const [tab, setTab] = useState<'qr' | 'events'>('qr');   // phones: the QR and the bookings take turns, so the page never scrolls
  const [errs, setErrs] = useState<{ name?: string; college?: string; phone?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(true);
  // Only accounts the server says may scan (admins, the staff list, and Cosmos IDs an admin gave attendance-portal access)
  // get the shortcuts below. Every other participant gets null and never sees them.
  const [staff, setStaff] = useState<StaffInfo | null>(null);
  useEffect(() => {
    if (!BACKEND_ENABLED || !profile || !authUser) { setStaff(null); return; }
    let stop = false;
    fetchMyStaff().then((s) => { if (!stop) setStaff(s); }, () => { if (!stop) setStaff(null); });
    return () => { stop = true; };
  }, [authUser?.email, profile?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const googleSignIn = () => {
    setBusy(true);
    // noted for after the sign-in (Google reloads the page): an admin goes straight on to the admin panel
    try { sessionStorage.setItem(ADMIN_HOP_KEY, '1'); } catch { /* storage blocked */ }
    signInWithGoogle(remember).catch((err) => notify(backendError(err))).finally(() => setBusy(false));
  };
  // Just signed in here: an admin account opens the admin panel; everyone else stays on My Pass.
  useEffect(() => {
    if (!BACKEND_ENABLED || !authUser) return;
    let hop = false;
    try { hop = sessionStorage.getItem(ADMIN_HOP_KEY) === '1'; } catch { /* storage blocked */ }
    if (!hop) return;
    // (the note is cleared only once the answer is in, so a re-render in between cannot lose it)
    const email = authUser.email;
    fetchMyAccess().then((a) => {
      try { sessionStorage.removeItem(ADMIN_HOP_KEY); } catch { /* storage blocked */ }
      if (a.admin && email === authUser.email && window.location.hash === '#mypass') openStaffPage('#admin');
    }, () => { try { sessionStorage.removeItem(ADMIN_HOP_KEY); } catch { /* storage blocked */ } });
  }, [authUser?.email]);   // eslint-disable-line react-hooks/exhaustive-deps
  // The QR never changes, so it is kept on the device until sign-out: My Pass shows it the moment the page
  // opens, and it keeps working with no connection at all.
  const [qr, setQr] = useState(() => (BACKEND_ENABLED ? cachedQr() : ''));
  const [myPass, setMyPass] = useState<MyPassData | null>(null);
  useEffect(() => {
    if (!profile) { if (!BACKEND_ENABLED) setQr(''); setMyPass(null); return; }
    const draw = (text: string) =>
      QRCode.toDataURL(text, { width: 480, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#020617', light: '#ffffff' } });
    if (!BACKEND_ENABLED) {
      draw(qrPayload(profile)).then(setQr, () => setQr(''));
      return;
    }
    // One permanent QR, signed by the server: fetched when My Pass opens (until it arrives, or with no connection,
    // the saved copy is shown and still scans). Booked events and attendance refresh so a scan shows up.
    let stop = false;
    let retry = 0;
    const loadQr = () => {
      clearTimeout(retry);
      fetchQrToken().then(draw).then(
        (url) => { if (!stop) { setQr(url); cacheQr(url); } },
        () => { if (!stop) retry = window.setTimeout(loadQr, 8000); }   // keep the saved QR, try again soon
      );
    };
    const refreshPass = () => fetchMyPass().then((d) => { if (!stop) setMyPass(d); }, () => {});
    loadQr(); refreshPass();
    const passTimer = window.setInterval(refreshPass, 20000);
    const onVisible = () => { if (document.visibilityState === 'visible') refreshPass(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop = true; clearTimeout(retry); clearInterval(passTimer); document.removeEventListener('visibilitychange', onVisible); };
  }, [profile?.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const name = normalizeName(`${form.name} ${form.initial}`);   // kept as one name, the initial last: SHARVAN R
    // each mistake is shown under its own box, and the first one gets the cursor
    const bad: typeof errs = {
      name: !form.name.trim() ? 'Please enter your name.' : form.name.replace(/[^A-Z]/g, '').length < 2 || !isCapsName(name) ? 'Please enter your name, letters only.' : '',
      college: collegeError(form.college),
      email: BACKEND_ENABLED || /^\S+@\S+\.\S+$/.test(form.email.trim()) ? '' : 'Please enter your email address.',
      // An Indian mobile number: 10 digits starting 6 – 9, and not a made-up one (the server checks 10 digits too)
      phone: mobileError(form.phone)
    };
    setErrs(bad);
    const first = (['name', 'college', 'email', 'phone'] as const).find((k) => bad[k]);
    if (first) { document.getElementById(`mp-${first}`)?.focus(); return; }
    if (BACKEND_ENABLED) {
      // The server issues the ID and takes the email from the verified Google account.
      setBusy(true);
      createMyProfile({ name, phone: form.phone.trim(), college: form.college.trim() })
        .then(onProfile, (err) => notify(backendError(err)))
        .finally(() => setBusy(false));
      return;
    }
    onProfile(createProfile({ name, email: form.email.trim(), phone: form.phone.trim(), college: form.college.trim() }));
  };

  const set = (k: 'name' | 'initial' | 'college' | 'email' | 'phone', v: string) => { setForm((f) => ({ ...f, [k]: v })); setErrs((x) => ({ ...x, [k]: '' })); };
  const wrong = (k: keyof typeof errs) => errs[k] && <p id={`mp-${k}-err`} role="alert" className="cid-err">{errs[k]}</p>;
  const fields = (
    <>
      <div>
        <div className="cid-name">
          <div>
            <label htmlFor="mp-name" className="cid-lbl">Name</label>
            <input id="mp-name" type="text" autoComplete="given-name" autoCapitalize="characters" spellCheck={false} maxLength={70} placeholder="VIJAY" value={form.name}
              aria-invalid={!!errs.name} aria-describedby={errs.name ? 'mp-name-err' : undefined} onChange={(e) => set('name', capsName(e))} className="cid-in" />
          </div>
          <div>
            <label htmlFor="mp-initial" className="cid-lbl">Initial</label>
            <input id="mp-initial" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={6} placeholder="J" value={form.initial}
              onChange={(e) => set('initial', capsName(e).replace(/[^A-Z]+/g, ' '))} className="cid-in" />
          </div>
        </div>
        {wrong('name')}
      </div>
      <div>
        <label htmlFor="mp-college" className="cid-lbl">College</label>
        <CollegeField id="mp-college" value={form.college} onChange={(v) => set('college', v)} error={errs.college} className="cid-in" />
        {wrong('college')}
      </div>
      {!BACKEND_ENABLED && (
        <div>
          <label htmlFor="mp-email" className="cid-lbl">Email</label>
          <input id="mp-email" type="email" autoComplete="email" placeholder="you@gmail.com" value={form.email} aria-invalid={!!errs.email}
            aria-describedby={errs.email ? 'mp-email-err' : undefined} onChange={(e) => set('email', e.target.value)} className="cid-in" />
          {wrong('email')}
        </div>
      )}
      <div>
        <label htmlFor="mp-phone" className="cid-lbl">Mobile number</label>
        <PhoneField value={form.phone} onChange={(v) => set('phone', v)} error={errs.phone} className="cid-in" />
      </div>
      <button type="submit" disabled={busy} className="idkey w-full disabled:opacity-60">
        <QrCode className="w-5 h-5" aria-hidden="true" /> <span>{busy ? 'Creating…' : 'Get Cosmos ID'}</span>
      </button>
    </>
  );
  // the ID card: it fills in as the visitor types, and stays as their card once the ID is made
  const mine = profile ?? { name: normalizeName(`${form.name} ${form.initial}`), college: form.college };
  const badge = (
    <div className="cid-badge" aria-hidden={profile ? undefined : true}>
      <span className="cid-slot" />
      <img src={COSMOS_LOGO} alt="" className="cid-logo" />
      <svg className="cid-face" viewBox="0 0 202 220">
        <circle cx="101" cy="108" r="92" fill="#fff" opacity=".2" />
        <path d="M14 244c2-54 30-78 87-78s85 24 87 78z" fill="#f4f1ff" /><path d="M62 174h78v24q-39 18-78 0z" fill="#cfc8e6" />
        <rect x="24" y="88" width="18" height="44" rx="8" fill="#b9b0d6" /><rect x="160" y="88" width="18" height="44" rx="8" fill="#b9b0d6" />
        <circle cx="101" cy="108" r="68" fill="#fff" /><path d="M101 40a68 68 0 0 1 0 136 74 74 0 0 0 0-136z" fill="#ddd7ee" />
        <rect x="47" y="72" width="108" height="76" rx="37" fill="#17122e" /><path d="M58 108c0-18 12-28 30-28h22c-26 6-36 20-38 46-9-2-14-8-14-18z" fill="#7a5cc8" />
        <circle cx="132" cy="96" r="5" fill="#fff" /><circle cx="121" cy="88" r="2.5" fill="#fff" />
      </svg>
      <div className="cid-foot">
        <b className={mine.name ? '' : 'is-empty'}>{mine.name || 'YOUR NAME'}</b>
        <span className={mine.college ? '' : 'is-empty'}>{mine.college || 'Your college'}</span>
        {profile ? <span className="cid-no cid-no-big">{profile.id}</span> : <span className="cid-no">COS27-<i>••••</i><QrCode className="w-7 h-7" /></span>}
      </div>
    </div>
  );

  return (
    <section className="mp-page">
      <div className="mp-top">
        <h1>{profile ? 'Your Cosmos ID' : 'Get your Cosmos ID'}</h1>
        <p>{profile ? 'Show this QR at the gate and at every event you booked.' : 'You need it to register, join a team and get certificates.'}</p>
      </div>

      {profile ? (
        <div className="cid cid-mine" data-tab={tab}>
          {badge}
          <div className="cid-form">
          {BACKEND_ENABLED && !!myPass?.passes.length && (
            <div className="idq-tabs" role="tablist" aria-label="My pass">
              {([['qr', 'Entry QR'], ['events', 'My events']] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
          )}
          <div className="idq">
            <div className="idq-code">{qr && <img src={qr} alt={`QR code for ${profile.id}`} />}</div>
            <div>
              <h2>Your entry QR</h2>
              {BACKEND_ENABLED
                ? <p>One QR for the whole fest. It works without internet, so save a screenshot, and keep it to yourself.</p>
                : <p>Show it at the gate and at each event you booked.</p>}
            </div>
          </div>
          {BACKEND_ENABLED && <div className="idq-list"><PassStatus data={myPass} /></div>}
          {/* Staff only: shown when this Google account is on the server's staff list. The buttons are a
              convenience; the scanner and admin pages (and the database) check the account again themselves. */}
          <div className="idq-go">
            {BACKEND_ENABLED && staff && (
              <button type="button" onClick={() => openStaffPage('#scan')} className="tfb tfb-gold px-5 py-3 text-xs">
                <ScanLine className="w-4 h-4" /> {staff.role === 'scanner' ? 'Attendance portal' : 'Open scanner'}
              </button>
            )}
            {BACKEND_ENABLED && staff?.role === 'admin' && (
              <button type="button" onClick={() => openStaffPage('#admin')} className="tfb tfb-gold px-5 py-3 text-xs">
                <Shield className="w-4 h-4" /> Admin panel
              </button>
            )}
            {qr && !BACKEND_ENABLED && (
              <a href={qr} download={`${profile.id}-QR.png`} className="tfb tfb-gold px-5 py-3 text-xs"><Download className="w-4 h-4" /> Download QR</a>
            )}
            <button type="button" onClick={() => { if (BACKEND_ENABLED) signOutUser(); else { signOutProfile(); onProfile(null); } }} className="tfb tfb-blue px-5 py-3 text-xs">Sign out</button>
          </div>
          </div>
        </div>
      ) : BACKEND_ENABLED ? (
        <div className="cid">
          {badge}
          <div className="cid-form">
          {!authReady ? (
            <p className="text-center text-sm font-mono text-slate-400">Checking your sign-in…</p>
          ) : !authUser ? (
            <>
              <button
                type="button"
                onClick={googleSignIn}
                disabled={busy}
                className="tfb tfb-gold w-full py-3.5 text-xs tracking-[0.18em] gap-3 disabled:opacity-60"
              >
                <GoogleMark /> {busy ? 'OPENING GOOGLE…' : 'SIGN IN WITH GOOGLE'}
              </button>
              <label className="flex items-center justify-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="w-4 h-4 accent-amber-400" />
                Remember me on this device
              </label>
              <p className="text-xs text-slate-400 text-center leading-relaxed">
                Your Cosmos ID is tied to your Google account, so only you can use it. Your details are stored securely and are never shown to other participants.
              </p>
            </>
          ) : (
            <form onSubmit={create} noValidate className="cid-rows">
              <div className="cid-who">
                <span className="truncate">Signed in as <b>{authUser.email}</b></span>
                <button type="button" onClick={() => signOutUser()}>Switch account</button>
              </div>
              {fields}
            </form>
          )}
          </div>
        </div>
      ) : (
        <div className="cid">
          {badge}
          <form onSubmit={create} noValidate className="cid-form cid-rows">
            <button type="button" disabled className="tfb tfb-gold w-full py-3.5 text-xs gap-3 opacity-60 cursor-not-allowed" title="Google sign-in arrives with the backend">
              <GoogleMark /> Sign in with Google (coming soon)
            </button>
            {fields}
          </form>
        </div>
      )}
      {IDENTITY_DEMO && !BACKEND_ENABLED && <DemoNote>IDs are saved only in this browser until Google sign-in and the backend are connected.</DemoNote>}
    </section>
  );
}

/* ===================== "NATIONAL LEVEL TECHNO FEST" SCROLL SECTION ===================== */
// Second "page" after the hero: an opaque Cybertron backdrop (drifting energon shards on dark steel,
// a faint hex grid and a big Autobot insignia) where the headline assembles as you scroll.
// Scroll progress is written to one CSS variable (--p, 0 → 1); every transform reads it in CSS,
// so React never re-renders while scrolling.

// Drifting energon shards: short diagonal streaks with a slight colour split (like a fast camera pass).
function EnergonShards({ className, density = 1 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowTier = document.documentElement.classList.contains('tier-low');
    const COUNT = Math.max(6, Math.round((lowTier ? 26 : 60) * density));
    const COLORS = ['200,215,255', '200,215,255', '138,169,255', '148,197,255'];
    let w = 0, h = 0, raf = 0, visible = false, last = performance.now();
    // The streaks fade in (instead of popping on at full brightness) whenever they start up again: when the
    // section first shows, when it scrolls back into view, and when the EXPLORE glide that held them ends.
    const FADE_IN = 0.9;                          // seconds
    let fade = reduce ? 1 : 0, held = false;
    // Also wipes the last frame, so streaks left over from an earlier visit don't flash up during the glide back in.
    const restartFade = () => { if (reduce) return; fade = 0; if (w && h) g.clearRect(0, 0, w, h); };
    type Shard = { x: number; y: number; len: number; speed: number; alpha: number; c: string; thick: number };
    const shards: Shard[] = [];
    const spawn = (s: Partial<Shard> = {}): Shard => ({
      x: Math.random() * w, y: Math.random() * h,
      len: 14 + Math.random() * 46, speed: 40 + Math.random() * 120,
      alpha: 0.25 + Math.random() * 0.6, c: COLORS[(Math.random() * COLORS.length) | 0],
      thick: Math.random() < 0.2 ? 2.2 : 1.2, ...s
    });
    const resize = () => {
      // Hidden (0 × 0: built behind the hero page, or the page switched back to the hero): keep the last
      // real size and leave the shards alone. Otherwise they would all (re)spawn in the same corner and fly
      // along one diagonal — a single long streak across the headline.
      const nw = cv.clientWidth, nh = cv.clientHeight;
      if (!nw || !nh) return;
      if (!w || !h) restartFade();                // first real size: the section has just appeared
      // thin streaks: no need for more than ~1.6 million pixels, however big or dense the screen is
      const dpr = Math.min(window.devicePixelRatio || 1, lowTier ? 1 : 1.5, Math.sqrt(1.6e6 / (nw * nh)));
      w = nw; h = nh;
      cv.width = Math.max(1, Math.round(w * dpr));
      cv.height = Math.max(1, Math.round(h * dpr));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!shards.length) for (let i = 0; i < COUNT; i++) shards.push(spawn());
    };
    // Shards fly down-right at a shallow angle.
    const DX = Math.cos(0.38), DY = Math.sin(0.38);
    const draw = (dt: number) => {
      if (!w || !h) return;
      g.clearRect(0, 0, w, h);
      fade = Math.min(1, fade + dt / FADE_IN);
      const k = fade * fade * (3 - 2 * fade);     // ease in and out
      if (k <= 0) return;
      g.globalAlpha = k;
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      for (const s of shards) {
        s.x += DX * s.speed * dt;
        s.y += DY * s.speed * dt;
        if (s.x - s.len > w || s.y - s.len > h) Object.assign(s, spawn({ x: -Math.random() * w * 0.3, y: Math.random() * h - h * 0.3 }));
        const x2 = s.x - DX * s.len, y2 = s.y - DY * s.len;
        // faint red/blue ghosts either side, then the bright core
        g.lineWidth = s.thick;
        g.strokeStyle = `rgba(239,68,68,${s.alpha * 0.35})`;
        g.beginPath(); g.moveTo(s.x - 1.5, s.y); g.lineTo(x2 - 1.5, y2); g.stroke();
        g.strokeStyle = `rgba(56,189,248,${s.alpha * 0.35})`;
        g.beginPath(); g.moveTo(s.x + 1.5, s.y); g.lineTo(x2 + 1.5, y2); g.stroke();
        g.strokeStyle = `rgba(${s.c},${s.alpha})`;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(x2, y2); g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      // the streaks hold still while EXPLORE / the way back glides: that second's frame time goes to the page
      if (tfDrive.on || sceneGate.glide) { held = true; return; }
      if (held) { held = false; restartFade(); }  // the glide just ended: bring the streaks in gently
      draw(dt);
    };
    resize();
    draw(0);
    // Only animate while on screen.
    const io = new IntersectionObserver(([e]) => {
      const wasVisible = visible;
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !wasVisible) restartFade();
      if (visible && !reduce) { last = performance.now(); raf = requestAnimationFrame(loop); }
    });
    io.observe(cv);
    const ro = new ResizeObserver(() => { resize(); draw(0); });
    ro.observe(cv);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/* One continuous scene behind everything from the passes down to the FAQ: deep space. Nebula clouds in the arena
   colours, two layers of stars, a few shooting streaks and the curved edge of a planet glowing along the bottom.
   It is sticky (it stays put while the sections scroll over it), so the lower half of the site reads as one place;
   the sections themselves are see-through and keep only their own soft accents. Pure CSS/SVG, no WebGL. */
// The lower sections used to have their own sticky sky; now the one fixed universe (CosmosBackdrop) runs behind the
// whole page, so there is no second sky and no seam where it would start.
function CybertronWorld() {
  return null;
}

/* ---------------- Mobile number field (the same rules as the taxi booking site) ---------------- */
// Digits only; a pasted +91 / 91 / 0 in front is dropped; at most 10 digits.
const cleanMobile = (v: string) => { let d = v.replace(/\D/g, ''); if (d.length > 10) d = d.replace(/^(91|0)/, ''); return d.slice(0, 10); };
// Made-up looking numbers: one or two different digits (9999999999, 6464646464), one digit six times in a row,
// a short block repeated (9123491234), or a straight run (9876543210).
const fakeMobile = (d: string) => {
  if (new Set(d).size <= 2 || /(\d)\1{5,}/.test(d)) return true;
  for (let n = 2; n <= 5; n++) if (d.slice(0, n).repeat(10).startsWith(d)) return true;
  return '01234567890123456789'.includes(d) || '98765432109876543210'.includes(d);
};
const mobileError = (v: string) => {
  const d = cleanMobile(v);
  if (!d) return 'Please enter your mobile number.';
  if (d.length !== 10) return 'Mobile number must be 10 digits.';
  if (!/^[6-9]/.test(d)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
  if (fakeMobile(d)) return 'This does not look like a real mobile number.';
  return '';
};
// +91 fixed in front, 10 digits typed; a letter or an 11th digit is refused on the spot with a note under the field,
// and once 10 digits are in, a number that cannot be real is pointed out before submitting.
function PhoneField({ value, onChange, className, error }: { value: string; onChange: (v: string) => void; className: string; error?: string }) {
  const [note, setNote] = useState('');
  // the first digit is checked as soon as it is typed, the whole number once all ten are in
  const n = cleanMobile(value).length;
  const live = n === 10 || (n > 0 && !/^[6-9]/.test(value)) ? mobileError(value.length === 10 ? value : value.padEnd(10, '4')) : '';
  const msg = note || live || error || '';
  return (
    <div>
      <div className={`ph-field ${msg ? 'is-bad' : ''}`}>
        <span className="ph-cc" aria-hidden="true">+91</span>
        <input id="mp-phone" type="tel" inputMode="numeric" autoComplete="tel-national" enterKeyHint="done" placeholder="10-digit mobile number"
          value={value} aria-invalid={!!msg} aria-describedby={msg ? 'mp-phone-err' : undefined}
          onChange={(e) => {
            const raw = e.target.value, v = cleanMobile(raw);
            setNote(v === raw ? '' : raw.replace(/\D/g, '').length > 10 ? 'Mobile number is 10 digits.' : 'Numbers only. Letters and symbols are not allowed.');
            onChange(v);
          }}
          className={`${className} ph-input`} />
        <span className={`ph-n ${n === 10 && !live ? 'is-ok' : ''}`} aria-hidden="true">{n === 10 && !live ? '✓' : `${n}/10`}</span>
      </div>
      {msg && <p id="mp-phone-err" role="alert" className="ph-err cid-err">{msg}</p>}
    </div>
  );
}

function TechnoFestSection({ full = false }: { full?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTfP(el, '1'); return; }
    let raf = 0;
    const update = () => {
      raf = 0;
      if (tfDrive.on) return;   // the EXPLORE transition is animating this section
      if (page2.hidden || !el.offsetParent) { sceneGate.scroll = false; return; }   // hidden behind the hero page
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // The section is its own page now (reached through EXPLORE), so it is always fully assembled.
      setTfP(el, '1');
      // The 3D arena stays dimmed under this section and the prize vault, and lifts again before the
      // events section, where the robots need it.
      const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
      const roster = document.getElementById('roster');
      const leave = roster ? clamp01((vh - roster.getBoundingClientRect().top) / (vh * 0.6)) : 0;
        // Every section from here down has its own opaque backdrop (techno fest, prizes, the roster's armour
      // wall, passes, FAQ, footer), so once this section reaches the top nothing of the 3D scene is visible.
      sceneGate.scroll = r.top <= 1;
      pageVar('--hero-out', '1');
      pageVar('--scene-dim', (1 - leave).toFixed(3));   // same level the EXPLORE transition ends on
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      pageVar('--hero-out', '0');
      pageVar('--scene-dim', '0');
      sceneGate.scroll = false;
    };
  }, []);

  // Each word slides in from its own side; i staggers them so the headline assembles in order.
  // Clicking the headline sends a shimmer across the words and moves to the next colour of the cosmos.
  const SCHEMES = [
    ['cz-grad-star', 'text-white', 'cz-grad-nebula'],   // star gold, white, nebula pink-violet
    ['cz-grad-nebula', 'text-white', 'cz-grad-ice'],    // nebula, white, orbit blue
    ['cz-grad-ice', 'text-white', 'cz-grad-star']       // orbit blue, white, star gold
  ];
  const [scheme, setScheme] = useState(0);
  const [zap, setZap] = useState(0);   // bumps on every click to restart the flash animation
  const before = SCHEMES[(scheme + SCHEMES.length - 1) % SCHEMES.length];   // the colours it is turning over from
  const lines: { words: string[]; cls: string; old: string }[] = [
    { words: ['THE', 'BIGGEST'], cls: SCHEMES[scheme][0], old: before[0] },
    { words: ['NATIONAL', 'LEVEL'], cls: SCHEMES[scheme][1], old: before[1] },
    { words: ['TECHNO', 'FEST'], cls: SCHEMES[scheme][2], old: before[2] }
  ];
  const facts = [
    { label: 'Dates', value: 'Feb 11–12', sub: '2027 · two days' },
    { label: 'Arenas', value: '04', sub: 'Worlds to explore' },
    { label: 'Events', value: '10+', sub: 'Technical & fun' },
    { label: 'Hackathon', value: '24 h', sub: 'Build non-stop' }
  ];
  let wi = 0;
  return (
    <section ref={ref} className={`tf-sec relative z-10 overflow-hidden ${full ? 'tf-full' : ''}`} style={{ ['--p' as string]: 1 }}>
      {/* Backdrop: the universe shows through, with a soft violet light behind the headline and a faint COSMOS mark */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(120,110,255,.10)_0%,transparent_60%)]" />
      <div className="tf-hex tf-hex-fade tf-topfade absolute inset-0 opacity-[0.07]" />
      <img
        src={BASE + 'assets/cosmos-mark.webp'} alt="" aria-hidden="true" decoding="async"
        className="tf-emblem absolute left-1/2 top-1/2 w-[min(70vw,640px)] -translate-x-1/2 -translate-y-1/2 opacity-[0.06] pointer-events-none select-none"
      />
      <EnergonShards className="absolute inset-0 w-full h-full" />
      
      {/* Energon conduit, part 1: from under the fact panels down into the prize section */}
      <div className="pv-conduit absolute left-1/2 bottom-0 h-20 sm:h-24" aria-hidden="true"><i /><i /></div>

      {/* Fills the screen under the header: this is the page EXPLORE lands on */}
      <div className="tf-page relative min-h-[calc(100svh-5rem)] sm:min-h-0 flex flex-col items-center justify-center sm:justify-start px-4 pb-20 sm:pb-10 pt-3 sm:pt-4 text-center">
        {/* a fine line of starlight with a sparkle at its heart, above the college line */}
        <div className="cz-divider mb-5 sm:mb-6" aria-hidden="true"><i /><b /><i /></div>
        <p className="tf-kicker font-sans text-sm sm:text-lg font-semibold tracking-[0.06em] text-slate-200">
          KPR Institute of Engineering and Technology
        </p>
        <h2
          key={zap}
          aria-label="The biggest national level techno fest"
          onClick={() => { setScheme((n) => (n + 1) % SCHEMES.length); setZap((n) => n + 1); }}
          className={`cz-headline mt-5 font-bold uppercase leading-[1.02] cursor-pointer select-none ${zap ? 'tf-zap' : ''}`}
          style={{ fontSize: 'clamp(2.3rem, 6.4vw, 6rem)', letterSpacing: '.01em' }}
        >
          {lines.map((line, li) => (
            <span key={li} className="block">
              {line.words.map((word, k) => {
                const i = wi++;
                const from = k === 0 ? -1 : 1;
                return (
                  <span
                    key={word}
                    className="tf-word inline-block"
                    style={{ ['--i' as string]: i, ['--from' as string]: from, marginRight: k === 0 ? '0.18em' : 0 }}
                  >
                    {/* every letter is a tile with the old colour on one face and the new one on the next: a click turns
                        them over one after another, in a wave across the three lines */}
                    {[...word].map((ch, c) => (
                      <span key={c} className="tf-l" style={{ ['--w' as string]: c + (k ? line.words[0].length + 1 : 0) } as React.CSSProperties}>
                        {zap > 0 && <span className={`tf-l-old ${line.old}`} aria-hidden="true">{ch}</span>}
                        <span className={`tf-l-new ${line.cls}`}>{ch}</span>
                      </span>
                    ))}
                  </span>
                );
              })}
            </span>
          ))}
        </h2>
        <p className="tf-kicker mt-5 sm:mt-6 text-sm sm:text-lg font-medium tracking-[0.3em] text-slate-300 uppercase">
          Touch and feel the <span className="text-white font-bold">techno fest</span>
        </p>
        {/* the fest in four figures, each a solid plate in one world's colour (gold, pink, violet, blue) */}
        <div className="tf-plates mt-10 w-full max-w-4xl">
          {facts.map((f, k) => (
            <div key={f.label} className="tf-pl tf-win" style={{ ['--c' as string]: ['#f5b942', '#e0529c', '#a874ff', '#4ea8ff'][k % 4], ['--l' as string]: ['#ffd98a', '#ffa8d3', '#d2bcff', '#a9d4ff'][k % 4] } as React.CSSProperties}>
              <span className="tf-pl-k"><b>{String(k + 1).padStart(2, '0')}</b>{f.label}</span>
              <span className="tf-pl-v">{f.value}</span>
              <span className="tf-pl-s">{f.sub}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===================== PRIZE POOL SECTION ===================== */
// Deterministic golden motes so React re-renders don't reshuffle them.
const PRIZE_MOTES = Array.from({ length: 16 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 41.17 + n * 13.3) * 9731.7; return x - Math.floor(x); };
  return { left: r(1) * 100, top: 12 + r(2) * 74, size: 2 + r(3) * 3.5, dur: 7 + r(4) * 7, delay: -r(5) * 12 };
});

/* ========================= CHIEF GUESTS ========================= */
// The guests of the fest, from the admin panel. The first one is the headline: a spotlight with the name set
// huge beside a framed portrait; the rest follow as tall cards. A guest not yet announced shows an encrypted
// silhouette. Portraits are greyscale until pointed at, like a hologram coming online.
/* Roster artwork for each COSMOS arena (replaces the robot pictures): drawn in SVG, so nothing to download.
   SuperNova: a bursting star. Nebula: a glowing gas cloud with new stars. BigBang: a spiral galaxy from one point.
   Orbit: a ringed planet with moons. Each turns slowly (CSS), held still for reduced motion and weak devices. */
/** The universe behind the site: nebula clouds, three layers of slowly drifting and twinkling stars, shooting stars,
 *  a distant spiral galaxy, a ringed planet and a small moon. Pure CSS (transforms and opacity only); the low tier
 *  and reduced motion get it still. Used fixed behind the whole page and sticky behind the lower sections. */
// Deterministic so the sky is the same on every visit: stars that travel across the screen at their own depth
// (near ones bigger, faster and brighter) and a few bright stars that twinkle in place.
const SKY_TRAVEL = Array.from({ length: 34 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 91.7 + n * 37.3) * 43758.5453; return x - Math.floor(x); };
  const depth = r(1);
  return { y: r(2) * 100, s: 1 + depth * 2.2, dur: 70 - depth * 48, delay: -r(3) * 70, o: 0.35 + depth * 0.6, tint: i % 5 };
});
const SKY_TWINKLE = Array.from({ length: 10 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 53.1 + n * 11.9) * 24634.6345; return x - Math.floor(x); };
  return { x: 4 + r(1) * 92, y: 4 + r(2) * 88, s: 6 + r(3) * 8, delay: -r(4) * 5 };
});
const SKY_TINTS = ['#ffffff', '#cfe0ff', '#ffe9be', '#e6d6ff', '#ffd1e8'];
function CosmosSky() {
  return (
    <>
      <div className="cz-nebula absolute inset-0" />
      {/* the Milky Way: a faint diagonal river of countless stars with a dark dust lane through it */}
      <div className="cz-milkyway" />
      <div className="cz-dust-stars" />
      {/* the deep sky, painted once: true-colour stars, bright ones with spikes, the Milky Way's star river and dust
          lanes, two far galaxies and a star cluster */}
      <DeepSky />
      <div className="cz-starfield cz-sf-1" /><div className="cz-starfield cz-sf-2" /><div className="cz-starfield cz-sf-3" />
      <div className="cz-galaxy"><i /></div>
      {/* a gas giant half in shadow with its rings, a cratered moon and a far blue planet */}
      <div className="cz-giant"><span className="cz-giant-ring cz-giant-ring-back" /><i /><span className="cz-giant-ring" /></div>
      <div className="cz-moon" />
      <div className="cz-farplanet" />
      {/* satellites slowly crossing the sky, each with a blinking light, and a comet now and then */}
      <div className="cz-sat cz-sat-a">
        <svg viewBox="0 0 60 24" aria-hidden="true">
          <rect x="0" y="7" width="20" height="10" rx="1" fill="#24306b" stroke="#8fa6ff" strokeWidth=".8" />
          <path d="M5 7v10M10 7v10M15 7v10" stroke="#8fa6ff" strokeOpacity=".6" strokeWidth=".5" />
          <rect x="40" y="7" width="20" height="10" rx="1" fill="#24306b" stroke="#8fa6ff" strokeWidth=".8" />
          <path d="M45 7v10M50 7v10M55 7v10" stroke="#8fa6ff" strokeOpacity=".6" strokeWidth=".5" />
          <path d="M20 12h4M36 12h4" stroke="#c9d2e6" strokeWidth="1" />
          <rect x="24" y="6" width="12" height="12" rx="2" fill="#d9dee9" />
          <rect x="24" y="6" width="12" height="5" rx="2" fill="#ffffff" opacity=".7" />
          <path d="M30 6V1" stroke="#c9d2e6" strokeWidth=".8" />
          <circle className="cz-sat-blink" cx="30" cy="1" r="1.4" fill="#ff5a5a" />
        </svg>
      </div>
      <div className="cz-sat cz-sat-b">
        <svg viewBox="0 0 60 24" aria-hidden="true">
          <rect x="0" y="7" width="20" height="10" rx="1" fill="#24306b" stroke="#8fa6ff" strokeWidth=".8" />
          <path d="M5 7v10M10 7v10M15 7v10" stroke="#8fa6ff" strokeOpacity=".6" strokeWidth=".5" />
          <rect x="40" y="7" width="20" height="10" rx="1" fill="#24306b" stroke="#8fa6ff" strokeWidth=".8" />
          <path d="M45 7v10M50 7v10M55 7v10" stroke="#8fa6ff" strokeOpacity=".6" strokeWidth=".5" />
          <path d="M20 12h4M36 12h4" stroke="#c9d2e6" strokeWidth="1" />
          <rect x="24" y="6" width="12" height="12" rx="2" fill="#d9dee9" />
          <rect x="24" y="6" width="12" height="5" rx="2" fill="#ffffff" opacity=".7" />
          <path d="M30 6V1" stroke="#c9d2e6" strokeWidth=".8" />
          <circle className="cz-sat-blink" cx="30" cy="1" r="1.4" fill="#ff5a5a" />
        </svg>
      </div>
      {/* real meteors now and then: curved, tapering, burning out (canvas, only running while one is alight) */}
      <SkyMeteors />
      <div className="cz-travel">
        {SKY_TRAVEL.map((t, i) => (
          <i key={i} style={{ top: `${t.y}%`, width: t.s, height: t.s, opacity: t.o, background: SKY_TINTS[t.tint],
            boxShadow: `0 0 ${t.s * 3}px ${SKY_TINTS[t.tint]}`, animationDuration: `${t.dur}s`, animationDelay: `${t.delay}s` }} />
        ))}
      </div>
      <div className="cz-twinkle">
        {SKY_TWINKLE.map((t, i) => (
          <i key={i} style={{ left: `${t.x}%`, top: `${t.y}%`, width: t.s, height: t.s, animationDelay: `${t.delay}s` }} />
        ))}
      </div>
    </>
  );
}
/* Two satellites low on either side of the home page, where the old arena boards stood (wide screens only): on the
   left the date and the venue's map coordinates,
   on the right the latest two announcements from the admin panel (live, like the old arena boards). Each is a glass
   screen on a small mast with two solar panels and a blinking beacon, bobbing slowly. Flat HTML/CSS. */
function HomeSatellites({ announcements }: { announcements: Announcement[] }) {
  const latest = announcements.slice(0, 2);
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  const facts: [string, string][] = [
    ['Date', 'Feb 11 – 12, 2027'],
    ['Venue', 'KPRIET, Coimbatore'],
    ['Coordinates', '11.0782° N, 77.1386° E']
  ];
  // the satellite each board hangs from: a gold-foil body, two solar arrays of blue cells on silver frames, a dish
  // and a whip antenna with a beacon; the board below is its screen
  const craft = (id: string) => (
    <svg className="sat-craft" viewBox="0 0 300 74" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-cell`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c4fa8" /><stop offset=".5" stopColor="#162a63" /><stop offset="1" stopColor="#0c1838" /></linearGradient>
        <linearGradient id={`${id}-foil`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fbe3a0" /><stop offset=".35" stopColor="#d6a645" /><stop offset=".6" stopColor="#f2cf78" /><stop offset="1" stopColor="#9c7224" /></linearGradient>
        <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2f5fb" /><stop offset="1" stopColor="#8f99ad" /></linearGradient>
      </defs>
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'translate(300 0) scale(-1 1)' : undefined}>
          {/* the boom from the body out to the arrays: a small truss (solid fills: a gradient on a flat line is not drawn) */}
          <rect x="110" y="34.6" width="19" height="4.8" rx=".8" fill="#9aa4b8" />
          <path d="M110 35.2 H129 M110 38.8 H129" stroke="#e6ebf3" strokeWidth=".6" />
          <path d="M112 35.4 L115.5 38.6 L119 35.4 L122.5 38.6 L126 35.4" stroke="#5b6476" strokeWidth=".7" fill="none" />
          {/* the drive where the boom meets the body */}
          <rect x="126" y="32.5" width="4" height="9" rx="1" fill="#c9d0dc" stroke="#6b7488" strokeWidth=".5" />
          {[0, 1].map((k) => {
            const x = 6 + k * 54;
            return (
              <g key={k}>
                <rect x={x} y="25" width="50" height="24" rx="1.2" fill={`url(#${id}-cell)`} stroke="#c9d2e4" strokeWidth=".9" />
                {[1, 2, 3, 4, 5, 6, 7].map((c) => <path key={c} d={`M${x + c * 6.25} 25.5 V48.5`} stroke="#5f7fd0" strokeOpacity=".45" strokeWidth=".55" />)}
                <path d={`M${x + .5} 37 H${x + 49.5}`} stroke="#5f7fd0" strokeOpacity=".55" strokeWidth=".6" />
                <path d={`M${x + 2} 27 L${x + 18} 27`} stroke="#ffffff" strokeOpacity=".35" strokeWidth=".8" />
              </g>
            );
          })}
          {/* the hinge between the two panels of an array */}
          <rect x="55.2" y="33.5" width="5.6" height="7" rx="1" fill="#b4bccb" stroke="#5b6476" strokeWidth=".5" />
          <path d="M56 37 H60" stroke="#eef2f8" strokeWidth=".8" />
        </g>
      ))}
      {/* body: foil facets */}
      <rect x="128" y="24" width="44" height="28" rx="2.5" fill={`url(#${id}-foil)`} stroke="#fff1c4" strokeOpacity=".7" strokeWidth=".8" />
      <path d="M128 33 L142 30 L156 35 L172 31" stroke="#8a6420" strokeOpacity=".5" strokeWidth=".7" fill="none" />
      <path d="M128 44 L146 41 L160 46 L172 42" stroke="#fff4cf" strokeOpacity=".45" strokeWidth=".7" fill="none" />
      <rect x="140" y="52" width="20" height="5" rx="1" fill={`url(#${id}-steel)`} />
      {/* dish and antenna */}
      <path d="M137 24 C137 12 157 10 160 18" fill="#e9eef8" stroke="#aeb8cc" strokeWidth=".8" />
      <path d="M148.5 19 L152 12" stroke="#cfd6e4" strokeWidth="1" />
      <path d="M166 24 V6" stroke="#cfd6e4" strokeWidth="1" />
      <circle cx="166" cy="5" r="2.2" className="sat-beacon" />
      {/* the line down to the board */}
      <path d="M150 57 V74" stroke="#8f99ad" strokeWidth="1.2" strokeDasharray="2 2" />
    </svg>
  );
  return (
    <>
      <aside className="sat sat-l" aria-label="COSMOS'27 at a glance" style={{ ['--c' as string]: '#a874ff' }}>
        {craft('sat1')}
        <div className="sat-body cz-plate">
          <p className="sat-head"><Calendar aria-hidden="true" /><span className="sat-head-t">Fest at a glance</span></p>
          <dl className="sat-facts">
            {facts.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{k === 'Coordinates'
                ? <a href={VENUE_MAP} target="_blank" rel="noopener noreferrer" className="sat-coord">{v}</a>
                : v}</dd></div>
            ))}
          </dl>
        </div>
      </aside>
      <aside className="sat sat-r" aria-label="Latest announcements" style={{ ['--c' as string]: '#4ea8ff' }}>
        {craft('sat2')}
        <div className="sat-body cz-plate">
          <p className="sat-head"><Megaphone aria-hidden="true" /><span className="sat-head-t">Announcements</span></p>
          {latest.length ? (
            <ul className="sat-news">
              {latest.map((a) => (
                <li key={a.id}><time dateTime={a.created_at}><b>{day(a.created_at).split(' ')[0]}</b>{day(a.created_at).split(' ')[1]}</time><span>{a.message}</span></li>
              ))}
            </ul>
          ) : (
            <div className="sat-quiet"><span className="sat-quiet-pic" aria-hidden="true"><CrewFace /></span><p><b>Nothing new yet</b>News from the organisers will show here.</p></div>
          )}
        </div>
      </aside>
    </>
  );
}

function CosmosBackdrop() {
  return <div className="cz-sky fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true"><CosmosSky /></div>;
}

function CosmicArt({ kind }: { kind: string }) {
  // a unique id per copy: the roster and the arena page both draw one, and a gradient referenced from a hidden
  // copy does not paint (that left the planets invisible)
  const id = `ca-${kind}-${React.useId().replace(/:/g, '')}`;
  const stars = (n: number, seed: number, cx = 200, cy = 200, spread = 170) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 137.508 + seed) * (Math.PI / 180), r = spread * Math.sqrt(((i * 7919 + seed * 13) % 997) / 997);
      return <circle key={i} className="ca-twinkle" style={{ animationDelay: `${(i % 7) * 0.45}s` }}
        cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={0.8 + ((i * 31) % 5) * 0.35} fill="#fff" opacity={0.75} />;
    });
  if (kind === 'supernova') return (
    <svg viewBox="0 0 400 400" className="cosmic-art">
      <defs>
        <radialGradient id={`${id}-g`}><stop offset="0" stopColor="#fffbe8" /><stop offset=".12" stopColor="#ffe9a8" /><stop offset=".3" stopColor="#ffb21e" stopOpacity=".75" /><stop offset=".62" stopColor="#ff6a1a" stopOpacity=".18" /><stop offset="1" stopColor="#ff6a1a" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-r`} x1="0" x2="1"><stop offset="0" stopColor="#ffe7a8" stopOpacity="0" /><stop offset=".5" stopColor="#fff4d0" /><stop offset="1" stopColor="#ffe7a8" stopOpacity="0" /></linearGradient>
      </defs>
      {stars(40, 11)}
      <circle cx="200" cy="200" r="196" fill={`url(#${id}-g)`} />
      <g className="ca-spin-slow" style={{ transformOrigin: '200px 200px' }}>
        {Array.from({ length: 12 }, (_, i) => <rect key={i} x="20" y={199 - (i % 3 === 0 ? 1.6 : 0.8)} width="360" height={i % 3 === 0 ? 3.2 : 1.6} fill={`url(#${id}-r)`} transform={`rotate(${i * 15} 200 200)`} opacity={i % 3 === 0 ? 0.9 : 0.45} />)}
      </g>
      <circle className="ca-wave" cx="200" cy="200" r="70" fill="none" stroke="#ffd27a" strokeWidth="2" style={{ transformOrigin: '200px 200px' }} />
      <circle cx="200" cy="200" r="34" fill="#fffaf0" />
    </svg>
  );
  if (kind === 'nebula') return (
    <svg viewBox="0 0 400 400" className="cosmic-art">
      <defs>
        {[['a', '#ff3b6b'], ['b', '#c026d3'], ['c', '#7c3aed'], ['d', '#ff6a3d']].map(([k, c]) => (
          <radialGradient key={k} id={`${id}-${k}`}><stop offset="0" stopColor={c} stopOpacity=".85" /><stop offset=".55" stopColor={c} stopOpacity=".3" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>
        ))}
      </defs>
      <g className="ca-spin-slow" style={{ transformOrigin: '200px 200px' }}>
        <ellipse cx="170" cy="190" rx="150" ry="95" fill={`url(#${id}-b)`} transform="rotate(-25 200 200)" />
        <ellipse cx="235" cy="215" rx="135" ry="80" fill={`url(#${id}-a)`} transform="rotate(18 200 200)" />
        <ellipse cx="200" cy="165" rx="105" ry="70" fill={`url(#${id}-c)`} transform="rotate(40 200 200)" />
        <ellipse cx="245" cy="250" rx="70" ry="45" fill={`url(#${id}-d)`} />
        {stars(70, 3, 200, 200, 150)}
      </g>
      {[[150, 175, 9], [248, 214, 12], [205, 150, 7], [182, 246, 8]].map(([x, y, r], i) => (
        <g key={i} className="ca-twinkle" style={{ animationDelay: `${i * 0.7}s` }}>
          <circle cx={x} cy={y} r={r * 1.8} fill="#ffd0e6" opacity=".25" /><circle cx={x} cy={y} r={r * 0.45} fill="#fff" />
        </g>
      ))}
    </svg>
  );
  if (kind === 'bigbang') {
    const arm = (k: number) => Array.from({ length: 70 }, (_, i) => {
      const u = i / 70, a = k * Math.PI + u * 4.6, r = 10 + u * 175;
      const x = 200 + Math.cos(a) * r, y = 200 + Math.sin(a) * r * 0.62;
      return <circle key={`${k}-${i}`} cx={x} cy={y} r={3.4 - u * 2.2} fill={u < 0.3 ? '#fde7ff' : u < 0.7 ? '#c084fc' : '#60a5fa'} opacity={1 - u * 0.55} />;
    });
    return (
      <svg viewBox="0 0 400 400" className="cosmic-art">
        <defs><radialGradient id={`${id}-g`}><stop offset="0" stopColor="#fff" /><stop offset=".2" stopColor="#e9d5ff" /><stop offset=".55" stopColor="#a855f7" stopOpacity=".35" /><stop offset="1" stopColor="#a855f7" stopOpacity="0" /></radialGradient></defs>
        {stars(40, 29)}
        <g className="ca-spin" style={{ transformOrigin: '200px 200px' }}>{arm(0)}{arm(1)}</g>
        <circle className="ca-wave" cx="200" cy="200" r="60" fill="none" stroke="#d8b4fe" strokeWidth="2" style={{ transformOrigin: '200px 200px' }} />
        <circle cx="200" cy="200" r="78" fill={`url(#${id}-g)`} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 400" className="cosmic-art">
      <defs>
        <linearGradient id={`${id}-p`} x1="0" y1="0" x2="0" y2="1">
          {[0, .12, .22, .35, .48, .6, .72, .85, 1].map((o, i) => <stop key={o} offset={o} stopColor={['#1e3a8a', '#3b82f6', '#2563eb', '#60a5fa', '#1d4ed8', '#3b82f6', '#93c5fd', '#2563eb', '#1e3a8a'][i]} />)}
        </linearGradient>
        <radialGradient id={`${id}-s`} cx=".35" cy=".3"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".45" /></radialGradient>
        <radialGradient id={`${id}-h`}><stop offset=".55" stopColor="#60a5fa" stopOpacity=".45" /><stop offset="1" stopColor="#60a5fa" stopOpacity="0" /></radialGradient>
      </defs>
      {stars(45, 7)}
      <circle cx="200" cy="200" r="120" fill={`url(#${id}-h)`} />
      {/* back half of the rings, the planet, then the front half */}
      <ellipse cx="200" cy="205" rx="168" ry="38" fill="none" stroke="#bfdbfe" strokeOpacity=".45" strokeWidth="10" transform="rotate(-14 200 205)" />
      <circle cx="200" cy="200" r="78" fill={`url(#${id}-p)`} />
      <circle cx="200" cy="200" r="78" fill={`url(#${id}-s)`} />
      <path d="M 32 205 A 168 38 0 0 0 368 205" fill="none" stroke="#dbeafe" strokeOpacity=".75" strokeWidth="10" transform="rotate(-14 200 205)" />
      <g className="ca-spin" style={{ transformOrigin: '200px 200px' }}>
        <circle cx="200" cy="40" r="9" fill="#e2e8f0" /><circle cx="360" cy="230" r="6" fill="#cbd5e1" /><circle cx="70" cy="320" r="7" fill="#e2e8f0" />
      </g>
    </svg>
  );
}

// An unrevealed guest: a figure in eclipse. A dark silhouette in front of a glowing ring of light, an orbit
// passing behind it and a few stars, with a quiet "arriving soon" tag. A revealed guest shows their photo.
function GuestSilhouette() {
  const id = `gs-${React.useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 200 240" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-sky`} cx="50%" cy="38%" r="70%">
          <stop offset="0" stopColor="#2a2350" /><stop offset=".55" stopColor="#0e0f24" /><stop offset="1" stopColor="#05060e" />
        </radialGradient>
        <radialGradient id={`${id}-rim`}>
          <stop offset=".78" stopColor="#cfe0ff" stopOpacity="0" /><stop offset=".86" stopColor="#ffffff" stopOpacity=".95" /><stop offset="1" stopColor="#a9c2ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-fig`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b0c1a" /><stop offset="1" stopColor="#04050b" /></linearGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${id}-sky)`} />
      {[[24, 30], [170, 44], [150, 18], [40, 120], [178, 140], [16, 196], [120, 30], [64, 14]].map(([x, y], i) => (
        <circle key={i} className="ca-twinkle" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={y} r={i % 3 ? 0.9 : 1.4} fill="#fff" opacity=".8" />
      ))}
      <ellipse cx="100" cy="92" rx="92" ry="22" fill="none" stroke="#a9c2ff" strokeOpacity=".35" strokeWidth="1.2" transform="rotate(-12 100 92)" />
      <circle cx="100" cy="86" r="58" fill={`url(#${id}-rim)`} />
      <path d="M100 46c22 0 37 17 37 41 0 17-7 31-17 39 4 8 11 12 24 16 21 8 38 21 42 54H14c4-33 21-46 42-54 13-4 20-8 24-16-10-8-17-22-17-39 0-24 15-41 37-41z" fill={`url(#${id}-fig)`} />
      <path d="M8 92 A 92 22 0 0 0 192 92" transform="rotate(-12 100 92)" fill="none" stroke="#cfe0ff" strokeOpacity=".55" strokeWidth="1.4" />
    </svg>
  );
}
function GuestPortrait({ g, big = false }: { g: Guest; big?: boolean }) {
  return (
    <div className={`guest-frame ${big ? 'guest-frame-big' : ''}`}>
      {g.revealed && g.photo
        ? <img src={g.photo} alt={g.name} loading="lazy" decoding="async" className="guest-photo" />
        : <GuestSilhouette />}
      {!g.revealed && <span className="guest-soon"><span aria-hidden="true">✦</span> Arriving soon</span>}
    </div>
  );
}
function GuestsSection({ guests }: { guests: Guest[] }) {
  // Every guest in one row of equal cards, the chief guest first (gold). Any number works: the cards shrink to
  // fit (about six across on a laptop); past that the row slides sideways, with arrows on wide screens and a
  // swipe on phones.
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const check = () => setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    el.scrollLeft = 0;
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', check); ro.disconnect(); };
  }, [guests.length]);
  if (!guests.length) return null;
  const name = (g: Guest) => (g.revealed && g.name ? g.name : 'To be announced');
  const slide = (dir: number) => { const el = row.current; if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' }); };
  return (
    <section id="guests" aria-labelledby="guests-title" className="guests-sec relative scroll-mt-20 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="guests-glow absolute inset-0" />
      </div>
      <div className="pv-conduit absolute left-1/2 top-0 h-16 sm:h-20" aria-hidden="true"><i /><i /></div>
      <div className="relative sec-wrap">
        <div className="text-center sec-hd space-y-3">
          <SectionLabel n="05">Guests</SectionLabel>
          <h2 id="guests-title" className="sec-title">Chief guests</h2>
        </div>

        <div className={`guest-rail ${edge.l ? 'g-more-l' : ''} ${edge.r ? 'g-more-r' : ''}`}>
          <div ref={row} className="guest-row" role="list">
            {guests.map((g, i) => (
              <article key={g.id} role="listitem" className={`guest-card ${i === 0 ? 'guest-card-lead' : ''}`}>
                <GuestPortrait g={g} big={i === 0} />
                <div className="guest-card-text">
                  <HudLabel>{g.tag}</HudLabel>
                  <h3 className={`hud-title guest-card-name mt-2 ${g.revealed && g.name ? (i === 0 ? 'guest-card-name-lead' : '') : 'text-slate-400'}`}>{name(g)}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-snug">{g.revealed && g.role ? g.role : 'Revealed soon'}</p>
                </div>
              </article>
            ))}
          </div>
          {edge.l && <button type="button" onClick={() => slide(-1)} aria-label="Previous guests" className="guest-arrow guest-arrow-l"><ChevronLeft className="w-5 h-5" /></button>}
          {edge.r && <button type="button" onClick={() => slide(1)} aria-label="More guests" className="guest-arrow guest-arrow-r"><ChevronRight className="w-5 h-5" /></button>}
        </div>
      </div>
    </section>
  );
}

/* =========================== SPONSORS ============================= */
// Mission patches: every partner is a round embroidered patch, the way each space mission has its own. The two
// presenters are the large ones; the partner slots nobody has taken yet are patches with their edge still unsewn.
const PATCH_HUES = ['#ffc65c', '#ff8cc4', '#bf9dff', '#74c0ff'];
const PATCH_ICONS: Record<string, React.ComponentType<{ strokeWidth?: number }>> = {
  'Title Sponsor': PatchCrown, 'Associate Sponsor': PatchHands, 'Technical Partner': PatchChip,
  'Knowledge Partner': PatchBook, 'Media Partner': PatchCamera, 'Food Partner': PatchFood
};
const patchHue = (tier: string, i: number) => { const k = Object.keys(PATCH_ICONS).findIndex((t) => t.toLowerCase() === tier.toLowerCase()); return PATCH_HUES[(k < 0 ? i : k) % 4]; };   // a role keeps its colour once it is taken
const patchCut = (t: string) => t.length > 26 ? `${t.slice(0, 25).trimEnd()}…` : t;
// no logo yet: a short name goes in the middle, a long one as its initials (the ring still carries the name)
const patchMark = (n: string) => n.length <= 16 && n.split(/\s+/).every((w) => w.length <= 9) ? n : n.split(/\s+/).filter((w) => /^[a-z0-9]/i.test(w)).slice(0, 4).map((w) => w[0]).join('');
function MissionPatch({ tier, hue, s, big }: { tier: string; hue: string; s?: Sponsor; big?: boolean }) {
  const id = React.useId();
  const foot = s ? patchCut(s.name) : 'Slot open';
  const size = (t: string) => Math.min(16.5, 226 / (t.length * .74));   // long names shrink to stay inside their half of the ring
  const Icon = PATCH_ICONS[tier] ?? PatchCrown;
  const cls = `patch${big ? ' patch-big' : ''}${s ? '' : ' patch-open'}`;
  const body = (
    <>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <path id={`${id}t`} d="M29 100a71 71 0 0 1 142 0" />
          <path id={`${id}b`} d="M19 100a81 81 0 0 0 162 0" />
        </defs>
        <circle className="patch-band" cx="100" cy="100" r="94" />
        <circle className="patch-rim" cx="100" cy="100" r="94" />
        {s && <circle className="patch-thread" cx="100" cy="100" r="94" />}
        <circle className={`patch-disc${s && !s.dark ? ' is-light' : ''}`} cx="100" cy="100" r="62" />
        <circle className="patch-stitch" cx="100" cy="100" r="57.5" />
        <text className="patch-t" style={{ fontSize: size(tier) }}><textPath href={`#${id}t`} startOffset="50%">{tier.toUpperCase()}</textPath></text>
        <text className="patch-t patch-n" style={{ fontSize: size(foot) }}><textPath href={`#${id}b`} startOffset="50%">{foot.toUpperCase()}</textPath></text>
        <path className="patch-star" d="M19 94l1.800 4.200 4.200 1.800-4.200 1.800-1.800 4.200-1.800-4.200-4.200-1.800 4.200-1.800zM181 94l1.800 4.200 4.200 1.800-4.200 1.800-1.800 4.200-1.800-4.200-4.200-1.800 4.200-1.800z" />
      </svg>
      <span className="patch-in">
        {!s ? <Icon strokeWidth={1.9} /> : s.logo ? <img src={s.logo} alt="" loading="lazy" decoding="async" /> : <b className={patchMark(s.name) === s.name ? '' : 'is-short'}>{patchMark(s.name)}</b>}
      </span>
    </>
  );
  const style = { ['--hue' as string]: hue } as React.CSSProperties;
  return s?.url
    ? <a className={cls} style={style} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${tier}: ${s.name} (opens their site)`}>{body}</a>
    : <div className={cls} style={style} role="img" aria-label={`${tier}: ${s ? s.name : foot}`} title={s?.name}>{body}</div>;
}
function SponsorsSection({ sponsors }: { sponsors: Sponsor[] }) {
  const order = (t: string) => { const i = SPONSOR_TIERS.findIndex((x) => x.toLowerCase() === t.toLowerCase()); return i < 0 ? 99 : i; };
  // The fest's presenters are always listed first; the sponsors an admin adds in the panel follow.
  const presenters: Sponsor[] = [
    { id: 'p-acmw', name: 'ACM-W', tier: 'Presented By', logo: BASE + 'assets/acmw.png', url: '', dark: true },
    { id: 'p-nexora', name: 'NEXORA', tier: 'Co-Presented By', logo: BASE + 'assets/nexora.png', url: '', dark: true }   // both logos are made for dark navy
  ];
  const all = [...presenters, ...sponsors.filter((x) => !presenters.some((p) => p.name.toLowerCase() === x.name.trim().toLowerCase()))];
  const tiers: { tier: string; items: Sponsor[] }[] = [];
  all.forEach((s) => {
    const g = tiers.find((x) => x.tier.toLowerCase() === s.tier.toLowerCase());
    if (g) g.items.push(s); else tiers.push({ tier: s.tier, items: [s] });
  });
  tiers.sort((a, b) => order(a.tier) - order(b.tier));
  const convoy = all.filter((s) => s.logo);
  const isPresenterTier = (t: string) => /presented by/i.test(t);
  // the partner slots shown as open: every usual tier that no sponsor fills yet
  const openSlots = ['Title Sponsor', 'Associate Sponsor', 'Technical Partner', 'Knowledge Partner', 'Media Partner', 'Food Partner']
    .filter((t) => !tiers.some((x) => x.tier.toLowerCase() === t.toLowerCase()));
  return (
    <section id="sponsors" aria-labelledby="sponsors-title" className="sponsors-sec relative scroll-mt-20 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {/* the same honeycomb as the chief guests above it */}
        <div className="tf-hex absolute inset-0 opacity-[0.05]" />
        <div className="sponsors-glow absolute inset-0" />
      </div>
      <div className="pv-conduit absolute left-1/2 top-0 h-16 sm:h-20" aria-hidden="true"><i /><i /></div>
      <div className="relative sec-wrap">
        <div className="text-center sec-hd space-y-3">
          <SectionLabel n="06">Partners</SectionLabel>
          <h2 id="sponsors-title" className="sec-title">Sponsors &amp; partners</h2>
        </div>

        {/* top: the presenters (Presented by, Co-presented by); then any sponsors an admin has added, by tier;
            then the partner slots still open, below them all */}
        <div className="sp-stack">
          <div className="patch-row">
            {tiers.filter((t) => isPresenterTier(t.tier)).flatMap((t) => t.items.map((s) => (
              <MissionPatch key={s.id} s={s} tier={t.tier} big hue={/^co/i.test(t.tier) ? '#74c0ff' : '#ffc65c'} />
            )))}
          </div>
          {tiers.some((t) => !isPresenterTier(t.tier)) && (
            <div className="patch-row">
              {tiers.filter((t) => !isPresenterTier(t.tier)).flatMap((t, i) => t.items.map((s) => (
                <MissionPatch key={s.id} s={s} tier={t.tier} hue={patchHue(t.tier, i)} />
              )))}
            </div>
          )}
          {openSlots.length > 0 && (
            <>
              <div className="patch-row patch-row-open">
                {openSlots.map((t, i) => <MissionPatch key={t} tier={t} hue={patchHue(t, i)} />)}
              </div>
              <p className="patch-note">Partner with COSMOS'27 and your logo goes on a patch.</p>
            </>
          )}
        </div>
      </div>

      {/* The convoy: every logo rolling past, twice over so the loop never shows a gap */}
      {convoy.length >= 3 && (
        <div className="sp-convoy" aria-hidden="true">
          <div className="sp-convoy-track" style={{ ['--n' as string]: convoy.length } as React.CSSProperties}>
            {[...convoy, ...convoy].map((s, i) => (
              <span key={i} className="sp-convoy-item"><img src={s.logo} alt="" loading="lazy" decoding="async" /></span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// FAQ, below the passes: chamfered Cybertronian panels, one open at a time. Answers use the site's own
// facts (dates, passes and prices come from the data above, so they stay in step).
// The site's own scrollbar. The browser's scrollbar takes ~15px of width on pages that scroll and none on pages
// that don't (the hero page), so every switch between them made the whole layout jump sideways and re-flow. This
// one floats over the page instead (the native bar is hidden while it is mounted), so the width never changes:
// a slim gold thumb that can be dragged, with the track clickable, shown only when the page actually scrolls.
// hold: stay hidden (the hero page and the switches to / from the techno-fest page, which scroll the page
// programmatically: the bar would appear mid-way and then jump to the top as the hero is dropped).
function SiteScrollbar({ hold, pin = false }: { hold: boolean; pin?: boolean }) {
  // Now a progress line along the top edge of the header: the native scrollbar stays hidden (no layout shift)
  // and this gold line fills from left to right with how far down the page you are.
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const rocketRef = useRef<HTMLDivElement>(null);
  const holdRef = useRef(hold);
  holdRef.current = hold;
  const pinRef = useRef(pin);
  pinRef.current = pin;
  const refreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('custom-scroll');
    const track = trackRef.current!, thumb = thumbRef.current!;
    let raf = 0, launchT = 0;
    const update = () => {
      raf = 0;
      // the glide to the techno-fest page: the line shows at its start at once, with nothing measured (reading the
      // page height on every frame of the glide forced a fresh layout each frame)
      if (pinRef.current && !holdRef.current) {
        if (!track.classList.contains('is-on')) {
          track.classList.remove('sb-launch'); void track.offsetWidth; track.classList.add('sb-launch');
          window.clearTimeout(launchT); launchT = window.setTimeout(() => track.classList.remove('sb-launch'), 800);
          track.classList.add('is-on');
          if (rocketRef.current) rocketRef.current.style.transform = 'translate3d(0, 0, 0)';
          thumb.style.transform = 'scaleX(0.01)';
        }
        return;
      }
      if (document.documentElement.classList.contains('cz-glide')) return;
      const maxScroll = root.scrollHeight - window.innerHeight;
      // while the switch to the techno-fest page glides, the line is already up (the rocket launches with the glide),
      // held at its start: the glide's own scrolling is not the visitor's place on the page
      const pinned = pinRef.current && !holdRef.current;
      const scrollable = pinned || (!holdRef.current && maxScroll > 2 && document.body.style.overflow !== 'hidden');
      // the line comes on (the techno-fest page has opened): the rocket's engine lights and it flies in from
      // off the left edge to its place, its trail drawing out behind it
      if (scrollable && !track.classList.contains('is-on')) {
        track.classList.remove('sb-launch'); void track.offsetWidth; track.classList.add('sb-launch');
        window.clearTimeout(launchT); launchT = window.setTimeout(() => track.classList.remove('sb-launch'), 800);
      }
      track.classList.toggle('is-on', scrollable);
      if (!scrollable) return;
      const p = pinned ? 0 : Math.min(1, Math.max(0, window.scrollY / maxScroll));
      // a little rocket rides the line's leading edge: at the left end at the top of the page, at the right end
      // at the bottom; the line is its trail, ending at its engine
      const rk = rocketRef.current, vw = root.clientWidth || window.innerWidth;
      const rw = rk ? rk.offsetWidth : 0, x = p * (vw - rw);
      if (rk) rk.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      thumb.style.transform = `scaleX(${(Math.min(vw, x + rw * .22) / vw).toFixed(4)})`;
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
    refreshRef.current = queue;
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    // The page's height changes without any single element to watch (pages switch, sections are revealed, content
    // overflows a one-screen root), so it is simply re-checked twice a second, plus on every scroll / resize,
    // page change and popup (which locks the page: the line hides).
    const tick = window.setInterval(queue, 500);
    window.addEventListener('hashchange', queue);
    window.addEventListener('popstate', queue);
    const mo = new MutationObserver(queue);
    mo.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    update();
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(launchT);
      root.classList.remove('custom-scroll');
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      window.removeEventListener('hashchange', queue);
      window.removeEventListener('popstate', queue);
      clearInterval(tick);
      mo.disconnect();
    };
  }, []);
  // the hold lifting (the techno-fest page has landed) or starting: show / hide right away
  useEffect(() => { refreshRef.current(); }, [hold, pin]);
  return (
    <div ref={trackRef} className="site-sb" aria-hidden="true">
      <div ref={thumbRef} className="site-sb-thumb" />
      <div ref={rocketRef} className="site-sb-rocket">
        <svg viewBox="0 0 44 16" className="block w-full h-full overflow-visible">
          <path className="sb-flame" d="M10 4.5 C5 5 2 7 0 8 C2 9 5 11 10 11.5 Z" fill="url(#sbFire)" />
          <defs>
            <linearGradient id="sbFire" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#fff3b8" /><stop offset=".45" stopColor="#ffb43a" /><stop offset="1" stopColor="#ff2d1a" stopOpacity="0" /></linearGradient>
            <linearGradient id="sbHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#dfe4ee" /><stop offset="1" stopColor="#8d96aa" /></linearGradient>
          </defs>
          <path d="M13 3 L9 0.5 L16 4 Z M13 13 L9 15.5 L16 12 Z" fill="#e23d3d" />
          <path d="M10 4.5 H32 C37 4.5 41 6.5 44 8 C41 9.5 37 11.5 32 11.5 H10 Z" fill="url(#sbHull)" />
          <path d="M34 4.9 C38.5 5.4 41.5 6.8 44 8 C41.5 9.2 38.5 10.6 34 11.1 Z" fill="#e23d3d" />
          <rect x="17" y="4.5" width="2.2" height="7" fill="#a874ff" /><rect x="19.2" y="4.5" width="2.2" height="7" fill="#e0529c" />
          <circle cx="27" cy="8" r="2.2" fill="#4ea8ff" stroke="#13235c" strokeWidth=".8" />
        </svg>
      </div>
    </div>
  );
}

/* ============================ FOOD & STAY ============================ */
// One page for staying over and eating: first the accommodation survey for the night of Feb 11 (Cosmos ID + name,
// checked by the server like certificates; the answer can be changed), then the hackathon food token. One backdrop across
// the page: a base-camp blueprint grid with energon cubes over it. On laptops everything fits on one screen.
const STAY_ROOMS = [{ id: 'men', label: "Men's room" }, { id: 'women', label: "Women's room" }] as const;
const HACK_MEALS = [
  { meal: 'Lunch', when: 'Feb 11', time: '1:00 PM', Icon: Sun },
  { meal: 'Dinner', when: 'Feb 11', time: '8:00 PM', Icon: Moon },
  { meal: 'Breakfast', when: 'Feb 12', time: '7:00 AM', Icon: Sunrise }
];

function FoodStayBackdrop() {
  useEffect(() => {
    sceneGate.page = true;
    return () => { sceneGate.page = false; };
  }, []);
  return (
    // a cool glow behind the stay card and a warm one behind the food card
    <div className="fs-bg fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
      <div className="fs-warm absolute inset-0" />
    </div>
  );
}

function FoodStayPage({ profile }: { profile: Profile | null }) {
  const [oid, setOid] = useState(profile?.id ?? '');
  const [name, setName] = useState(profile?.name ?? '');
  const [need, setNeed] = useState<boolean | null>(null);
  const [room, setRoom] = useState<'men' | 'women' | null>(null);
  const [busy, setBusy] = useState<'' | 'check' | 'send'>('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [saved, setSaved] = useState<StayStatus | null>(null);
  const [editing, setEditing] = useState(true);
  // food survey (counting only): uses the same Cosmos ID and name as the accommodation survey
  const [foodNeed, setFoodNeed] = useState<boolean | null>(null);
  const [foodSaved, setFoodSaved] = useState<FoodStatus | null>(null);
  const [foodEditing, setFoodEditing] = useState(true);
  const [foodBusy, setFoodBusy] = useState(false);
  const [foodErr, setFoodErr] = useState('');
  const showFood = (r: FoodStatus) => {
    setFoodSaved(r);
    if (r.answer) { setFoodNeed(r.answer.need); setFoodEditing(false); }
  };
  const sendFood = async () => {
    const bad = (checkWho() ? 'Enter your Cosmos ID and name in the accommodation survey first.' : '')
      || (foodNeed === null ? 'Say whether you need food.' : '');
    setFoodErr(bad);
    if (bad) return;
    setFoodBusy(true);
    try { showFood(await submitFoodSurvey(who().id, who().nm, !!foodNeed)); }
    catch (e) { setFoodErr(backendError(e)); } finally { setFoodBusy(false); }
  };

  const who = () => ({ id: oid.trim().toUpperCase(), nm: name.trim().replace(/\s+/g, ' ').toUpperCase() });
  const checkWho = () => {
    const { id, nm } = who();
    if (!/^COS27-\d{4,5}$/.test(id)) return 'Enter your Cosmos ID (for example COS27-4821).';
    if (!nm) return 'Enter your full name, exactly as registered.';
    return '';
  };
  const show = (r: StayStatus) => {
    setSaved(r);
    if (r.answer) { setNeed(r.answer.need); setRoom(r.answer.room); setEditing(false); }
  };
  const lookUp = async () => {
    const bad = checkWho();
    setErr(bad); setInfo('');
    if (bad) return;
    setBusy('check');
    try {
      const [r, f] = await Promise.all([stayAnswer(who().id, who().nm), foodAnswer(who().id, who().nm)]);
      if (f.answer) showFood(f);
      if (r.answer) show(r); else setInfo('No accommodation answer saved for this Cosmos ID yet. Answer the question below.');
    } catch (e) { setErr(backendError(e)); } finally { setBusy(''); }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfo('');
    const bad = checkWho()
      || (need === null ? 'Say whether you need accommodation.' : '')
      || (need && !room ? "Pick a men's or women's room." : '');
    setErr(bad);
    if (bad) return;
    setBusy('send');
    try { show(await submitStaySurvey(who().id, who().nm, !!need, need ? ['feb5'] : [], need ? room : null)); }
    catch (e2) { setErr(backendError(e2)); } finally { setBusy(''); }
  };

  return (
    <section className="fs-page relative min-h-[calc(100vh-5rem)] lg:min-h-[calc(100dvh-5rem)] lg:justify-center px-4 sm:px-6 lg:px-8 pt-10 pb-28 sm:pt-12 lg:pt-3 lg:pb-3 flex flex-col">
      <FoodStayBackdrop />
      <div className="relative w-full max-w-6xl mx-auto flex flex-col">
        <div className="text-center max-w-3xl mx-auto mb-8 lg:mb-4 space-y-2 lg:space-y-1.5">
          <SectionLabel>Food &amp; stay</SectionLabel>
          <h1 className="sec-title">Refuel &amp; recharge</h1>
          <p className="fs-sub text-slate-300 text-sm">A place to rest between the two days and fuel for the hackathon: tell us if you need a room, then see how food works.</p>
        </div>

        <div className="fs-book grid lg:grid-cols-2 gap-5 lg:gap-0 items-stretch">
          {/* 01 · Accommodation survey (left) */}
          {/* the left page: closed, it lies over the right one with the book's cover on its back, and turns over on the spine */}
          <div className="fs-leaf fs-leaf-l">
          <div className="fs-cover" aria-hidden="true"><img src={COSMOS_LOGO} alt="" /><b>Food &amp; Stay</b><span>Feb 11 – 12</span></div>
          <div className="fs-card fs-stay">
            <div className="fs-card-in">
              {/* a crescent moon over a quiet night sky: the one night of the stay */}
              <svg className="fs-art fs-art-moon" viewBox="0 0 120 120" aria-hidden="true">
                <defs><radialGradient id="fsMoonG" cx=".38" cy=".36"><stop offset="0" stopColor="#eaf4ff" /><stop offset=".6" stopColor="#a9d4ff" /><stop offset="1" stopColor="#4e6fb8" /></radialGradient></defs>
                <circle cx="60" cy="60" r="54" fill="#4ea8ff" opacity=".1" />
                <path d="M78 22a40 40 0 1 0 22 58A34 34 0 0 1 78 22z" fill="url(#fsMoonG)" />
                {[[18, 26, 1.6], [30, 92, 1.2], [104, 102, 1.4], [96, 14, 1], [12, 70, .9]].map(([x, y, r], k) => <circle key={k} cx={x} cy={y} r={r} fill="#fff" className="fs-twinkle" style={{ animationDelay: `${k * .7}s` }} />)}
              </svg>
              <div className="flex items-center gap-3">
                <span className="fs-step">01</span>
                <span className="fs-kicker"><BedDouble className="w-4 h-4" aria-hidden="true" /> Stay</span>
                <span className="flex-1 h-px bg-gradient-to-r from-cyan-400/50 to-transparent" />
              </div>
              <h2 className="fs-h">Accommodation survey</h2>
              <p className="mt-2 lg:mt-1 text-[13px] text-slate-300 leading-relaxed lg:leading-snug">Coming from outside Coimbatore? Rooms are for one night only, Feb 11, between the fest days. The organisers contact everyone who needs one with the details.</p>

              {!editing && saved?.answer ? (
                <div className="mt-5 fs-done" role="status">
                  <p className="text-[10px] font-mono font-bold tracking-[0.3em] text-emerald-400">ANSWER SAVED</p>
                  <p className="mt-1 text-lg font-black tracking-wide text-white">{saved.name}</p>
                  <p className="text-xs font-mono text-amber-300">{saved.optimus_id}</p>
                  <p className="mt-3 text-sm text-slate-200">
                    {saved.answer.need
                      ? <>Needs a room for the night of <b className="text-white">Feb 11</b> · <b className="text-white">{saved.answer.room === 'women' ? "Women's" : "Men's"} room</b></>
                      : <>Does not need accommodation.</>}
                  </p>
                  <button type="button" onClick={() => setEditing(true)} className="tfb tfb-blue mt-4 px-5 py-3 text-xs tracking-[0.2em]">CHANGE ANSWER</button>
                </div>
              ) : (
                <form onSubmit={send} noValidate className="mt-4 lg:mt-3 space-y-4 lg:space-y-3 flex-1 flex flex-col">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="fs-id" className="fs-lbl">COSMOS ID</label>
                      <input id="fs-id" value={oid} onChange={(e) => setOid(e.target.value.toUpperCase())} placeholder="COS27-4821" autoComplete="off" maxLength={11} className="fs-input font-mono" />
                    </div>
                    <div>
                      <label htmlFor="fs-name" className="fs-lbl">FULL NAME</label>
                      <input id="fs-name" value={name} onChange={(e) => setName(capsName(e))} placeholder="AS REGISTERED" autoComplete="name" maxLength={60} className="fs-input" />
                    </div>
                  </div>
                  <fieldset>
                    <legend className="fs-lbl">DO YOU NEED ACCOMMODATION ON THE NIGHT OF FEB 11?</legend>
                    <div className="grid grid-cols-2 gap-3">
                      {([true, false] as const).map((v) => (
                        <button key={String(v)} type="button" aria-pressed={need === v} onClick={() => setNeed(v)} className={`fs-choice fs-choice-lg ${need === v ? 'is-on' : ''}`}>
                          {v ? 'YES, I NEED A ROOM' : 'NO, NOT NEEDED'}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {need && (
                    <>
                      <fieldset>
                        <legend className="fs-lbl">ROOM</legend>
                        <div className="grid grid-cols-2 gap-3">
                          {STAY_ROOMS.map((r) => (
                            <button key={r.id} type="button" aria-pressed={room === r.id} onClick={() => setRoom(r.id)} className={`fs-choice ${room === r.id ? 'is-on' : ''}`}>{r.label.toUpperCase()}</button>
                          ))}
                        </div>
                      </fieldset>
                    </>
                  )}
                  {err && <Note>{err}</Note>}
                  {info && <Note tone="info">{info}</Note>}
                  <div className="!mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-4">
                    <button type="submit" disabled={!!busy} className="cz-act cz-act-blue disabled:opacity-60">
                      {busy === 'send' ? 'Saving…' : saved?.answer ? 'Save changes' : 'Send answer'}
                    </button>
                    <button type="button" onClick={lookUp} disabled={!!busy} className="text-xs font-mono font-bold tracking-widest text-cyan-300 hover:text-white underline-offset-4 hover:underline disabled:opacity-60">
                      {busy === 'check' ? 'CHECKING…' : 'ANSWERED ALREADY? SEE MY ANSWER'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          </div>

          {/* 02 · Food for the hackathon (right, the same size) */}
          <div className="fs-leaf fs-leaf-r">
          <div className="fs-card fs-food">
            <div className="fs-card-in">
              <div className="flex items-center gap-3">
                <span className="fs-step">02</span>
                <span className="fs-kicker"><UtensilsCrossed className="w-4 h-4" aria-hidden="true" /> Food court</span>
                <span className="flex-1 h-px bg-gradient-to-r from-amber-400/50 to-transparent" />
              </div>
              <div className="flex items-start justify-between gap-3">
                <h2 className="fs-h">Food</h2>
                <span className="fs-only">HACKATHON ONLY</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-x-5 gap-y-3">
                <div className="flex flex-col">
                  <span className="fs-price">₹100</span>
                  <span className="mt-1 fs-price-sub">Food tokens · paid at the hackathon venue</span>
                </div>
                {/* a fuel gauge: three meals, one segment each */}
                <div className="fs-gauge" aria-hidden="true">
                  <svg viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(245,185,66,.14)" strokeWidth="8" />
                    {[0, 1, 2].map((k) => <circle key={k} cx="50" cy="50" r="40" fill="none" stroke="#f5b942" strokeWidth="8" strokeLinecap="round"
                      pathLength="300" strokeDasharray="88 212" strokeDashoffset={-k * 100 - 6} transform="rotate(-90 50 50)" className="fs-gauge-seg" style={{ animationDelay: `${.15 + k * .18}s` }} />)}
                  </svg>
                  <span className="fs-gauge-v">3<small>Meals</small></span>
                </div>
              </div>
              {/* the three meals along one line, in the order they come: a lit stop for each */}
              <ol className="fs-tl mt-5">
                {HACK_MEALS.map((m) => (
                  <li key={m.meal}>
                    <span className="fs-tl-dot" aria-hidden="true"><m.Icon className="w-4 h-4" /></span>
                    <span className="fs-tl-name">{m.meal}</span>
                    <span className="fs-tl-when">{m.when} · <b>{m.time}</b></span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 mb-5 text-[13px] text-slate-300 leading-snug"><b className="text-white">How it works:</b> pay ₹100 at the hackathon venue, collect your food tokens, show one at each meal.</p>

              {/* Food survey: only to count how many members need food. A question, a two-way switch and send. */}
              <div className="fs-q mt-auto">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="fs-q-t">Will you eat at the hackathon?</p>
                  <span className="fs-q-k">Food survey</span>
                </div>
                <p className="mt-1 text-xs text-slate-400 leading-snug">Only to count members, so enough is arranged. You still pay ₹100 at the venue.</p>
                {!foodEditing && foodSaved?.answer ? (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2" role="status">
                    <p className="text-sm text-slate-200"><span className="text-emerald-400 font-bold">✓ Counted:</span> {foodSaved.answer.need ? 'you need food (lunch, dinner, breakfast).' : 'you do not need food.'}</p>
                    <button type="button" onClick={() => setFoodEditing(true)} className="fs-q-link">Change</button>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="fs-seg" role="group" aria-label="Do you need food?" data-on={foodNeed === true ? 'yes' : foodNeed === false ? 'no' : ''}>
                        {/* the gold thumb that springs across to the picked answer */}
                        <i className="fs-seg-thumb" aria-hidden="true" />
                        {([true, false] as const).map((v) => (
                          <button key={String(v)} type="button" aria-pressed={foodNeed === v} onClick={() => setFoodNeed(v)} className={foodNeed === v ? 'is-on' : ''}>
                            {v ? 'Yes, I need food' : 'No'}
                          </button>
                        ))}
                      </div>
                      <button type="button" onClick={sendFood} disabled={foodBusy} className="cz-act cz-act-gold disabled:opacity-60">{foodBusy ? 'Saving…' : 'Send'}</button>
                    </div>
                    {foodErr && <Note className="mt-2">{foodErr}</Note>}
                  </>
                )}
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================ TIMELINE ============================ */
// Two timelines: the key dates (registration, then what runs on each day) and the hour-by-hour schedule, with
// the event days and the 24-hour hackathon on two tabs. Each has a big sticky title on the left and a rail on the
// right that fills in, node by node, as the visitor scrolls past it.
type TlGroup = { label: string; items: string[] };
type TlItem = { when: string; title: string; text?: string; times?: [string, string][]; groups?: TlGroup[]; closes?: string };

const KEY_DATES: TlItem[] = [
  { when: '25 Dec', title: 'Website launch', text: 'The site goes live and passes open for booking. Book early: workshop seats are limited.' },
  { when: '29 Jan', title: 'Registrations close', text: 'Last day to book a pass and choose your events.', closes: '2027-01-29T23:59:59+05:30' },
  {
    when: '11 Feb', title: 'Day 1',
    times: [['09:30 AM', 'Inauguration'], ['10:30 AM', 'Hackathon']],
    groups: [
      { label: 'Technical events', items: ['Pitch It Up', 'Poster Presentation'] },
      { label: 'Non-technical events', items: ['IPL Auction', 'Photography'] },
      { label: 'Workshop 1', items: ['CyberMotion'] }
    ]
  },
  {
    when: '12 Feb', title: 'Day 2',
    groups: [
      { label: 'Technical events', items: ['Paper Presentation', 'Project Presentation'] },
      { label: 'Non-technical events', items: ['Free Fire'] },
      { label: 'Workshop 2', items: ['DataVerse'] }
    ]
  }
];
const EVENT_DAY_SCHEDULE: TlItem[] = [
  { when: '09:30 – 10:00 AM', title: 'Inauguration' },
  { when: '10:00 AM', title: 'Technical events' },
  { when: '11:30 AM – 1:00 PM', title: 'Workshop' },
  { when: '1:00 PM', title: 'Lunch' },
  { when: '2:00 PM', title: 'Non-technical events' }
];
const HACKATHON_SCHEDULE: TlItem[] = [
  { when: '11 Feb · 10:00 AM', title: 'Hackathon starts' },
  { when: '1:00 PM', title: 'Lunch' },
  { when: '2:00 PM', title: 'Round 1', text: 'Idea presentation' },
  { when: '8:00 PM', title: 'Dinner' },
  { when: '12 Feb · 2:00 AM', title: 'Round 2', text: 'Elimination round' },
  { when: '7:00 AM', title: 'Breakfast' },
  { when: '8:00 AM', title: 'Round 3', text: 'Final prototype round' },
  { when: '11:00 AM', title: 'Closing ceremony' }
];

// Every section opens the same way: its number and name in gold between hazard stripes, then the title in the
// fest's condensed gold type (.sec-title). One heading system across the page, like a printed programme.
function SectionLabel({ n, children }: { n?: string; children: React.ReactNode }) {
  return (
    <div className="inline-flex items-center gap-3 sm:gap-4">
      <span className="pass-hatch" style={{ ['--c' as string]: '#c2cce3' }} aria-hidden="true" />
      <span className="lead-label text-xs sm:text-sm">{n && <span className="sec-n">{n}</span>}{children}</span>
      <span className="pass-hatch lead-hatch-r" style={{ ['--c' as string]: '#c2cce3' }} aria-hidden="true" />
    </div>
  );
}

// One rail. The fill and the lit nodes follow the scroll position directly (no React state per frame).
// The warning under "Registrations close": how few days are left, and the way to act on it.
function Deadline({ closes, onRegister }: { closes: string; onRegister?: () => void }) {
  const days = Math.ceil((Date.parse(closes) - Date.now()) / 864e5);
  return (
    <div className="dl">
      <span className="dl-n"><b>{days}</b>{days === 1 ? 'day' : 'days'}</span>
      <div className="dl-b">
        <p className="dl-t"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22.5 21H1.5Z" /><path d="M12 10v5M12 17.8v.2" /></svg>{days === 1 ? 'Last day to register' : `Only ${days} days left`}</p>
        <p className="dl-s">Apply soon. After Jan 29 you cannot book a pass for COSMOS'27.</p>
        {onRegister && <button type="button" onClick={onRegister} className="dl-go">Register now<ChevronRight aria-hidden="true" /></button>}
      </div>
    </div>
  );
}

function TimelineRail({ items, compact, onRegister }: { items: TlItem[]; compact?: boolean; onRegister?: () => void }) {
  const railRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    let raf = 0;
    // where each stop sits inside the rail: measured once (and again on resize), so a scroll only reads the rail's
    // own position and moves one transform; the fill follows the scroll exactly, with no lag behind fast scrolling
    let stops: { li: HTMLElement; y: number; on: boolean }[] = [], end = 0;
    const measure = () => {
      const top = rail.getBoundingClientRect().top;
      stops = [...rail.querySelectorAll<HTMLElement>('.tl-node')].map((n) => ({ li: n.parentElement!, y: n.getBoundingClientRect().top + 8 - top, on: n.parentElement!.classList.contains('is-on') }));
      end = stops.length ? stops[stops.length - 1].y : 0;
      rail.style.setProperty('--tl-end', `${Math.max(0, end - 8)}px`);   // the track stops at the last node
    };
    const update = () => {
      raf = 0;
      if (page2.restHidden) return;   // hidden (hero page, or a switch gliding): measuring it would lay it all out
      if (!stops.length) measure();
      const line = window.innerHeight * 0.62 - rail.getBoundingClientRect().top;   // a node lights once it passes this line
      stops.forEach((st) => { const on = st.y <= line; if (on !== st.on) { st.on = on; st.li.classList.toggle('is-on', on); } });
      // the fill runs down to the line, capped at the last node
      const fill = Math.max(0, Math.min(end, line) - 8);
      rail.style.setProperty('--tl-k', end > 8 ? (fill / (end - 8)).toFixed(4) : '0');
    };
    // the day boxes (Day 1, Day 2) are given one height, the taller one's, so they read as a matching pair
    const evenBoxes = () => {
      const boxes = [...rail.querySelectorAll<HTMLElement>('.tl-gbox')];
      boxes.forEach((b) => { b.style.minHeight = ''; });
      const h = Math.max(0, ...boxes.map((b) => b.offsetHeight));
      if (boxes.length > 1) boxes.forEach((b) => { b.style.minHeight = `${h}px`; });
      if (!page2.restHidden) measure();
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
    const onResize = () => { evenBoxes(); queue(); };
    evenBoxes();
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { evenBoxes(); queue(); }) : null;
    ro?.observe(rail);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener('scroll', queue); window.removeEventListener('resize', onResize); };
  }, [items]);
  return (
    <ol ref={railRef} className={`tl-rail ${compact ? 'tl-compact' : ''}`}>
      {items.map((it, i) => (
        <li key={`${it.when}-${i}`} className="tl-item">
          <span className="tl-node" aria-hidden="true" />
          <div className="tl-when">{it.when}</div>
          <div className="tl-body">
            <h3 className="tl-title">{it.title}</h3>
            {it.text && <p className="tl-text">{it.text}</p>}
            {it.closes && Date.parse(it.closes) > Date.now() && (
              <Deadline closes={it.closes} onRegister={onRegister} />
            )}
            {it.times && (
              <ul className="tl-times">
                {it.times.map(([t, what]) => (
                  <li key={what}><span className="tl-t">{t}</span>{what}</li>
                ))}
              </ul>
            )}
            {it.groups && (
              <HudBox className="mt-3 tl-gbox" inner="px-4 py-0.5">
                <div className="tl-groups" style={{ ['--n' as string]: it.groups.length } as React.CSSProperties}>
                {it.groups.map((g) => (
                  <div key={g.label} className="tl-row">
                    <HudLabel>{g.label}</HudLabel>
                    <div className="min-w-0">
                      <div className="tl-names">
                        {g.items.map((x) => <span key={x} className="tl-name">{x}</span>)}
                      </div>
                    </div>
                  </div>
                ))}
                </div>
              </HudBox>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function TimelineSection({ onRegister }: { onRegister: () => void }) {
  const [tab, setTab] = useState<'events' | 'hackathon'>('events');
  const tabsRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<React.CSSProperties>({ opacity: 0 });
  useLayoutEffect(() => {
    const place = () => {
      const b = tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
      if (b) setPill({ left: b.offsetLeft, top: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight, opacity: 1 });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [tab]);
  const head = (n: string, label: string, title: React.ReactNode, sub: React.ReactNode) => (
    <div className="tl-head">
      {/* same label as FEST PASSES / CHOOSE YOUR LEADER: gold hazard hatches either side */}
      <SectionLabel n={n}>{label}</SectionLabel>
      <h2 className={`tl-big ${tab === 'hackathon' && n === '04' ? 'tl-big-long' : ''}`}>{title}</h2>
      <div className="tl-sub">{sub}</div>
    </div>
  );
  return (
    <section id="timeline" aria-label="Timeline" className="tl-sec relative scroll-mt-24">
      <div className="relative sec-wrap">
        <div className="tl-block">
          {head('03', 'Timeline', <>KEY<br />DATES</>, <p>From registration to the two fest days, Feb 11 – 12, 2027. All times are in Indian Standard Time.</p>)}
          <TimelineRail items={KEY_DATES} onRegister={onRegister} />
        </div>
        <div className="tl-block">
          {head('04', 'Schedule', <>{tab === 'events' ? 'EVENT' : 'HACKATHON'}<br />SCHEDULE</>, (
            <>
              <div className="tl-tabs" role="tablist" aria-label="Schedule" ref={tabsRef}>
                {/* the lit pill glides from one tab to the other instead of jumping */}
                <span className="tl-tab-pill" aria-hidden="true" style={pill} />
                {([['events', 'Event days'], ['hackathon', 'Hackathon']] as const).map(([k, label]) => (
                  <button key={k} type="button" role="tab" data-tab={k} aria-selected={tab === k} onClick={() => setTab(k)} className={`tl-tab ${tab === k ? 'is-on' : ''}`}>
                    {label}
                  </button>
                ))}
              </div>
              {tab === 'events' ? <p>The same plan on Day 1 and Day 2.</p> : (
                // a clock face with a mark for each hour, lighting up one after another round the 24
                <div className="h24">
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    {Array.from({ length: 24 }, (_, i) => <path key={i} d="M60 5v11" transform={`rotate(${i * 15} 60 60)`} style={{ ['--i' as string]: i }} />)}
                  </svg>
                  <b>24</b>
                  <p><strong>Hours non-stop</strong><span>One hackathon, Feb 11 – 12</span></p>
                </div>
              )}
            </>
          ))}
          <TimelineRail key={tab} items={tab === 'events' ? EVENT_DAY_SCHEDULE : HACKATHON_SCHEDULE} compact />
        </div>
      </div>
    </section>
  );
}

// The tape's facts, read from the site's own data so they stay in step with the rest of the page.
function FactTape({ latest }: { latest?: string }) {
  const events = HEROES.reduce((n, h) => n + h.events.length, 0);
  const facts = [
    ...(latest ? [latest] : []),
    'Feb 11 – 12, 2027',
    '₹1,00,000+ prize pool',
    '24-hour hackathon',
    'Internships for hackathon winners',
    `${HEROES.length} worlds`,
    `${events} events`,
    'KPRIET',
    'Get your Cosmos ID on My Pass'
  ];
  // A rocket crosses from right to left, climbing gently, and writes its smoke trail behind it as it goes; the
  // facts run inside the smoke. The trail is uncovered exactly behind the rocket's nozzle (both follow one timeline),
  // then it thins away and the rocket comes round again. Two copies of the facts: the run loops without a seam.
  const loop = [...facts, ...facts];
  // The rocket waits off screen until this strip scrolls into view, then sets off from the right edge, so people see
  // it launch. It resets once the strip leaves the screen, and launches again the next time it comes back.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setGo(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.6) setGo(true);
      else if (!e.isIntersecting) setGo(false);
    }, { threshold: [0, 0.6] });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrapRef} className={`tape-wrap rk${go ? ' rk-go' : ''}`}>
      <div className="rk-lane">
        {/* the trail is uncovered by a window that slides with the rocket while its contents slide the other way,
            so the smoke and the facts stay put on screen: two opposite transforms, nothing is repainted per frame */}
        <div className="rk-win">
          <div className="rk-win-in">
            <div className="rk-trail">
              <div className="rk-smoke" aria-hidden="true">{[0, 1, 2].map((k) => <i key={k} style={{ backgroundImage: `url(${BASE}assets/smoke.webp)` }} />)}</div>
              <div className="tape" role="marquee" aria-label={facts.join('. ')}>
                <div className="tape-run" aria-hidden="true">
                  {loop.map((f, i) => <span key={i}>{f}</span>)}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="rk-track">
        <div className="rk-rocket" aria-hidden="true">
          {/* exhaust: puffs of smoke billow out of the nozzle and spread */}
          <span className="rk-puffs">{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <i key={i} />)}</span>
          <svg viewBox="0 0 220 80" className="rk-ship block w-full h-auto overflow-visible">
            <defs>
              <linearGradient id="rkHull" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" /><stop offset=".35" stopColor="#eef1f7" /><stop offset=".7" stopColor="#b9c1d1" /><stop offset="1" stopColor="#6d778c" />
              </linearGradient>
              <linearGradient id="rkNose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff8a7a" /><stop offset=".5" stopColor="#e23d3d" /><stop offset="1" stopColor="#8e1d24" />
              </linearGradient>
              <linearGradient id="rkFin" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff6b5e" /><stop offset="1" stopColor="#9b1f27" />
              </linearGradient>
              <linearGradient id="rkBell" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#9aa3b5" /><stop offset=".5" stopColor="#4a5266" /><stop offset="1" stopColor="#262b38" />
              </linearGradient>
              <radialGradient id="rkPort" cx=".35" cy=".35">
                <stop offset="0" stopColor="#e9f3ff" /><stop offset=".45" stopColor="#5fb0ff" /><stop offset="1" stopColor="#13235c" />
              </radialGradient>
              <linearGradient id="rkFire" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#ffffff" /><stop offset=".15" stopColor="#fff3b8" /><stop offset=".45" stopColor="#ffb43a" />
                <stop offset=".75" stopColor="#ff5a24" stopOpacity=".7" /><stop offset="1" stopColor="#ff2d1a" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="rkGlow"><stop offset="0" stopColor="#ffcf6a" stopOpacity=".7" /><stop offset="1" stopColor="#ff7a2f" stopOpacity="0" /></radialGradient>
            </defs>
            {/* engine glow and fire, burning out behind (to the right) */}
            <ellipse cx="168" cy="40" rx="46" ry="22" fill="url(#rkGlow)" className="rk-glow" />
            <g className="rk-fire">
              <path d="M150 28 C176 26 200 33 220 40 C200 47 176 54 150 52 Z" fill="url(#rkFire)" />
              <path className="rk-fire-core" d="M150 32 C166 32 180 36 190 40 C180 44 166 48 150 48 Z" fill="#fffbe6" opacity=".9" />
            </g>
            {/* fins (the far one darker, behind the hull) */}
            <path d="M112 30 L140 6 C146 4 150 8 148 14 L138 34 Z" fill="#7a1820" />
            {/* hull: a long body with a rounded nose, shaded like polished metal */}
            <path d="M14 40 C24 24 52 19 96 19 L138 21 C142 21 144 24 144 28 L144 52 C144 56 142 59 138 59 L96 61 C52 61 24 56 14 40 Z" fill="url(#rkHull)" />
            <path d="M14 40 C22 27 38 21 58 20 L58 60 C38 59 22 53 14 40 Z" fill="url(#rkNose)" />
            <path d="M58 20 L64 20 L64 60 L58 60 Z" fill="#ffffff" opacity=".5" />
            {/* an arena-colour band and the porthole */}
            <rect x="104" y="19.6" width="5" height="41" fill="#f5b942" /><rect x="109" y="19.8" width="5" height="40.6" fill="#e0529c" />
            <rect x="114" y="20" width="5" height="40.2" fill="#a874ff" /><rect x="119" y="20.2" width="5" height="39.8" fill="#4ea8ff" />
            <circle cx="82" cy="38" r="9.5" fill="#3a4258" />
            <circle cx="82" cy="38" r="7.5" fill="url(#rkPort)" />
            <path d="M77 34 A6 6 0 0 1 84 32" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".9" />
            {/* the highlight along the top of the hull */}
            <path d="M30 30 C46 24 70 23 100 23 L136 25" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity=".85" />
            {/* near fin, nozzle bell */}
            <path d="M112 50 L140 74 C146 76 150 72 148 66 L138 46 Z" fill="url(#rkFin)" />
            <path d="M144 30 L154 26 L154 54 L144 50 Z" fill="url(#rkBell)" />
          </svg>
        </div>
        </div>
      </div>
    </div>
  );
}

// How to join, in four steps, with the two ways in beside them.
function JoinSteps({ onRegister, onMyPass }: { onRegister: () => void; onMyPass: () => void }) {
  const steps = [
    { t: 'Get your Cosmos ID', d: 'Open My Pass, sign in with Google and fill in your name, college and mobile number.' },
    { t: 'Pick your pass', d: 'One-Day, Two-Day, Exclusive or Hackathon, then choose the events you will attend.' },
    { t: 'Hackathon? Add your team', d: 'Teams of 3 or 4. The leader registers and adds each teammate by Cosmos ID and name.' },
    { t: 'Show your QR', d: 'One QR on My Pass for the gate and every event you booked. A screenshot works too.' }
  ];
  return (
    <section id="join" aria-labelledby="join-title" className="tl-sec relative scroll-mt-24">
      <div className="relative sec-wrap grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-14 items-start">
        <div className="sec-col">
          <SectionLabel n="03">How to join</SectionLabel>
          <h2 id="join-title" className="sec-title">Register in<br />four steps</h2>
          <p className="mt-4 text-slate-300 text-sm sm:text-base max-w-md">
            Registration happens on this site. Every participant needs their own Cosmos ID first, including each hackathon teammate.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Magnetic><button type="button" onClick={onRegister} className="tfb tfb-gold key-white px-6 py-3.5 text-xs tracking-[0.2em]"><span className="mag-in">Register now</span></button></Magnetic>
            <button type="button" onClick={onMyPass} className="tfb tfb-blue px-6 py-3.5 text-xs tracking-[0.2em]">My pass</button>
          </div>
        </div>
        <ol>
          {steps.map((st, i) => (
            <li key={st.t} className="join-step">
              <span className="join-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="join-t">{st.t}</h3>
                <p className="join-d">{st.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Gallery: the photos uploaded in the admin panel (Gallery tab), in its order, as chamfered frames with a gold edge.
// The first photo is the feature. Opening one shows its large version in a viewer (arrows / Escape / swipe).
// Nothing renders until the list has loaded and holds at least one photo.
function GallerySection() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (!BACKEND_ENABLED) return;
    let stop = false;
    // after the page has settled: the grid's previews never compete with the first paint
    const go = () => fetchGallery().then((r) => { if (!stop) setItems(Array.isArray(r) ? r : []); }, () => {});
    const id = window.setTimeout(go, 1200);
    return () => { stop = true; clearTimeout(id); };
  }, []);
  if (!items.length) return null;
  // A few photos sit in a centred row; from four on they run in a strip that scrolls rightward, round and round.
  const moving = items.length >= 4;
  const frame = (g: GalleryItem, i: number, copy = false) => (
    <li key={(copy ? 'c-' : '') + g.id} className="gal-item" aria-hidden={copy || undefined}>
      <button type="button" className="gal-frame group" tabIndex={copy ? -1 : undefined} onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}${g.caption ? `: ${g.caption}` : ''}`}>
        <img src={g.thumb} alt={g.caption || `COSMOS photo ${i + 1}`} loading="lazy" decoding="async" />
        {(g.caption || g.tag) && (
          <span className="gal-cap">
            {g.tag && <span className="gal-tag">{g.tag}</span>}
            {g.caption && <span className="gal-text">{g.caption}</span>}
          </span>
        )}
      </button>
    </li>
  );
  return (
    <section id="gallery" aria-labelledby="gallery-title" className="gal-sec relative scroll-mt-24 sec-pad">
      <div className="relative px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center sec-hd space-y-3">
          <SectionLabel>Gallery</SectionLabel>
          <h2 id="gallery-title" className="sec-title">Moments from the arena</h2>
          <p className="text-slate-300 text-sm sm:text-base">Frames from COSMOS, straight from the floor. Open a photo to see it full size.</p>
        </div>
      </div>
      {moving ? (
        <div className="gal-strip">
          {/* two copies side by side: the track slides one copy's width and loops without a seam */}
          <ul className="gal-track" style={{ ['--dur' as string]: `${Math.max(24, items.length * 6)}s` } as React.CSSProperties}>
            {items.map((g, i) => frame(g, i))}
            {items.map((g, i) => frame(g, i, true))}
          </ul>
        </div>
      ) : (
        <ul className="gal-row px-4">{items.map((g, i) => frame(g, i))}</ul>
      )}
      {open !== null && <GalleryViewer items={items} start={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

// Full-size viewer: the preview at once, the large version as soon as it arrives (cached for the visit).
const galleryCache = new Map<string, string>();
function GalleryViewer({ items, start, onClose }: { items: GalleryItem[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [, bump] = useState(0);
  const it = items[i];
  const go = (d: number) => setI((n) => (n + d + items.length) % items.length);
  useEffect(() => {
    lockUserScroll('viewer', true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => { lockUserScroll('viewer', false); window.removeEventListener('keydown', onKey); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (galleryCache.has(it.id)) return;
    let stop = false;
    fetchGalleryPhoto(it.id).then((src) => { if (src) { galleryCache.set(it.id, src); if (!stop) bump((n) => n + 1); } }, () => {});
    return () => { stop = true; };
  }, [it.id]);
  const touch = useRef<number | null>(null);
  return (
    createPortal(<div className="gal-view" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}
      onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => { const x0 = touch.current; touch.current = null; const x1 = e.changedTouches[0]?.clientX; if (x0 != null && x1 != null && Math.abs(x1 - x0) > 50) go(x1 < x0 ? 1 : -1); }}>
      <figure className="gal-view-frame" onClick={(e) => e.stopPropagation()}>
        <img src={galleryCache.get(it.id) ?? it.thumb} alt={it.caption || `COSMOS photo ${i + 1}`} />
        <figcaption className="gal-view-cap">
          <span className="min-w-0">
            {it.tag && <span className="gal-tag">{it.tag}</span>}
            {it.caption && <span className="gal-text">{it.caption}</span>}
          </span>
          <span className="gal-count">{String(i + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</span>
        </figcaption>
      </figure>
      {items.length > 1 && <>
        <button type="button" className="gal-nav gal-prev" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); go(-1); }}><ChevronLeft className="w-6 h-6" /></button>
        <button type="button" className="gal-nav gal-next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); go(1); }}><ChevronRight className="w-6 h-6" /></button>
      </>}
      <button type="button" className="gal-close" aria-label="Close" onClick={onClose}><X className="w-5 h-5" /></button>
    </div>, document.body)
  );
}

// Contact: the organisers as mission-control crew cards (an astronaut on a headset, in the same printed-card style as the
// passes), then the venue. Fills the whole screen, so CONTACT in the header shows this and nothing else.
function CrewFace() {   // an astronaut on a headset; coloured by --c
  return (
    <svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMax slice">
      {/* the call going out */}
      <g className="crew-wave" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"><path d="M157 73a18 18 0 0 0 0-24" /><path d="M165 81a30 30 0 0 0 0-40" /></g>
      <path d="M36 140c2-34 22-46 64-46s62 12 64 46z" fill="#f4f1ff" />
      <circle cx="100" cy="62" r="42" fill="#fff" /><path d="M100 20a42 42 0 0 1 0 84 46 46 0 0 0 0-84z" fill="#ddd7ee" />
      <rect x="67" y="40" width="66" height="46" rx="22" fill="#17122e" /><path d="M74 62c0-11 7-17 18-17h13c-16 4-22 12-23 28-5-1-8-5-8-11z" fill="var(--c)" />
      <circle cx="119" cy="54" r="3.4" fill="#fff" />
      {/* headset: ear cup and microphone */}
      <rect x="50" y="48" width="14" height="30" rx="7" fill="#17122e" /><rect x="136" y="48" width="14" height="30" rx="7" fill="#17122e" />
      <path d="M57 78c0 16 10 22 26 22" fill="none" stroke="#17122e" strokeWidth="5" strokeLinecap="round" /><rect x="80" y="94" width="18" height="11" rx="5.5" fill="#17122e" />
    </svg>
  );
}
function CrewCard({ c, role, color }: { c: Contact | null; role: string; color: string }) {
  return (
    <li className="crew" style={{ ['--c' as string]: color } as React.CSSProperties}>
      <span className="crew-pic" aria-hidden="true">
        <CrewFace />
      </span>
      <span className="crew-txt">
        <b>{c ? c.name : 'To be announced'}</b>
        <span>{c?.role || role}</span>
      </span>
      {c?.phone && <a href={telHref(c.phone)} className="crew-call" aria-label={`Call ${c.name}, ${c.phone}`}><Phone className="w-4 h-4" aria-hidden="true" /> {c.phone}</a>}
    </li>
  );
}

function ContactSection() {
  const groups = [
    { title: 'Faculty', people: OVERALL.faculty, size: OVERALL_FACULTY, role: 'Faculty coordinator', c: '#f5b942' },
    { title: 'Students', people: OVERALL.students, size: OVERALL_STUDENTS, role: 'Student coordinator', c: '#4ea8ff' }
  ];
  // Until the super admin fills them in, the cards say so (one per slot).
  const cards = groups.flatMap((g) => (g.people.length ? g.people : Array.from({ length: g.size }, () => null as Contact | null)).map((c, i) => ({ c, g, key: `${g.title}${i}` })));
  return (
    <section id="contact" aria-labelledby="contact-title" className="ct relative">
      <div className="ct-in" data-jump-in>
        <div className="text-center">
          <SectionLabel n="07">Contact</SectionLabel>
          <h2 id="contact-title" className="sec-title">Contact the organisers</h2>
          <p className="ct-sub">{cards.some((x) => x.c?.phone) ? 'Questions? Call any of us.' : 'Names and numbers will be posted here soon.'}</p>
        </div>
        <ul className="crew-row" style={{ ['--n' as string]: Math.min(cards.length, 5) }}>
          {cards.map(({ c, g, key }) => <CrewCard key={key} c={c} role={g.role} color={g.c} />)}
        </ul>
        <div className="ct-venue">
          <MapPin className="w-6 h-6" aria-hidden="true" />
          <p><b>KPR Institute of Engineering and Technology</b><span>Department of Computer Science and Engineering, Coimbatore</span></p>
          <div>
            <a href={VENUE_MAP} target="_blank" rel="noopener noreferrer" className="tfb tfb-gold px-5 py-3 text-xs">Get directions</a>
            <a href={FEST_ICS} download="cosmos27.ics" className="tfb tfb-blue px-5 py-3 text-xs"><CalendarPlus className="w-4 h-4" aria-hidden="true" /> Add to calendar</a>
          </div>
        </div>
      </div>
    </section>
  );
}

// A hand-drawn question-mark coin spinning on its upright axis above the FAQ title: a "?" face, a thin rim made of
// stacked outlines, and a plain back. It pauses face-on between turns.
function FaqCoin() {
  const gid = useId().replace(/:/g, '');
  // the "?" in the same colours as the Questions title under it (gold, white, pink, blue)
  const face = (q: boolean, k: number) => (
    <svg viewBox="0 0 100 100" className="faq-coin-face" aria-hidden="true">
      <defs>
        <linearGradient id={`${gid}-q${k}`} x1="0" y1="0" x2="1" y2=".2">
          <stop offset="0" stopColor="#ffe2a6" /><stop offset=".3" stopColor="#ffffff" /><stop offset=".62" stopColor="#f2c9ff" /><stop offset="1" stopColor="#b4d6ff" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill="#121316" stroke="#f4f4f5" strokeWidth="3.2" />
      {q && <text x="50" y="70" textAnchor="middle" fontSize="58" fontWeight="900" fontFamily="'Manrope', sans-serif"
        fill={`url(#${gid}-q${k})`}>?</text>}
    </svg>
  );
  return (
    <div className="faq-coin" aria-hidden="true">
      <div className="faq-coin-spin">
        {Array.from({ length: 9 }, (_, k) => <i key={k} className="faq-coin-rim" style={{ transform: `translateZ(${(k - 4) * 1.1}px)` }} />)}
        <div className="faq-coin-side" style={{ transform: 'translateZ(5px)' }}>{face(true, 0)}</div>
        <div className="faq-coin-side" style={{ transform: 'rotateY(180deg) translateZ(5px)' }}>{face(true, 1)}</div>
      </div>
    </div>
  );
}

function FaqSection() {
  const [open, setOpen] = useState(0);
  // Real doubts people have before and during the fest: how to sign up, pay, choose and change, get in, and
  // what happens when something on the site does not work. Answers only use what the site and its rules do.
  const faqs: { q: string; a: React.ReactNode }[] = [
    {
      q: 'How do I register, step by step?',
      a: <>1) Open <span className="text-slate-100 font-semibold">My Pass</span> and sign in with Google. 2) Fill in your name, college and 10-digit mobile number to get your Cosmos ID. 3) Press <span className="text-slate-100 font-semibold">Register</span>, pick a pass and the events you want, and submit. Your booking then appears on My Pass.</>
    },
    {
      q: 'The site asks me for an Cosmos ID before I can register. Why?',
      a: <>Every registration, team entry, gate scan and certificate is tied to your Cosmos ID (for example COS27-4821), so it has to exist first. It takes a minute from My Pass, and you only ever need one.</>
    },
    {
      q: 'Which pass should I pick?',
      a: <span className="block space-y-1.5">
        <span className="block"><span className="text-slate-100 font-semibold">One-Day</span>: one presentation, one workshop and one non-technical event on the day you choose.</span>
        <span className="block"><span className="text-slate-100 font-semibold">Two-Day</span>: two of each across Feb 11 and 12.</span>
        <span className="block"><span className="text-slate-100 font-semibold">Exclusive</span>: every event except the hackathon.</span>
        <span className="block"><span className="text-slate-100 font-semibold">Hackathon</span>: the 24-hour hackathon only, for your whole team.</span>
      </span>
    },
    {
      q: 'Can I join the hackathon and also attend other events?',
      a: <>Yes. The Hackathon pass and one fest pass (One-Day, Two-Day or Exclusive) can be held together. You can hold only one fest pass, and be in only one hackathon team. Keep in mind the hackathon runs non-stop from Feb 11, 10:00 AM to Feb 12, 11:00 AM.</>
    },
    {
      q: 'Can I change my events or pass after registering?',
      a: <>Not from the website: a submitted registration cannot be edited, so check your pass, day and events before you confirm. For a genuine change, speak to the organisers.</>
    },
    {
      q: 'How do we register a hackathon team?',
      a: <>Teams have 3 or 4 members and a mentor (optional). Every teammate first gets their own Cosmos ID; then the team leader registers the team and adds each teammate by Cosmos ID and name (they must match). The pass is priced per member.</>
    },
    {
      q: 'How do I get in on the day?',
      a: <>Open <span className="text-slate-100 font-semibold">My Pass</span> on your phone and show your QR at the gate, then again at each event you booked. It is one QR for everything and it never changes, so a screenshot works too, even without internet. Only scanned events count for certificates.</>
    },
    {
      q: 'My Pass is not showing my QR or my booking. What do I do?',
      a: <>Make sure you are signed in with the same Google account you registered with, and that you are online. Reload the page. If your booking still does not show, you may not have submitted the registration: open Register again and check.</>
    },
    {
      q: 'What should I bring?',
      a: <>Your phone with My Pass, and a laptop for the hackathon and the workshops. Hackathon teams bring their own laptops and dev kits; poster presenters bring a printed copy of their poster.</>
    },
    {
      q: 'Are food and Wi-Fi provided during the hackathon?',
      a: <>Lunch, dinner and breakfast are served during the 24-hour hackathon for ₹100: pay at the hackathon venue and collect your food tokens. Refreshments through the day and night and Wi-Fi are provided. Food tokens and the accommodation survey are on the Food &amp; Stay page; the hour-by-hour plan is in the Timeline section.</>
    },
    {
      q: 'How do certificates work?',
      a: <>After the fest, open the Certificate page with your Cosmos ID and download a certificate for every event where your QR was scanned. Workshops give a certificate on full attendance.</>
    }
  ];
  return (
    <section id="faq" className="faq-sec relative scroll-mt-24 overflow-hidden">
      <div className="faq-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="relative sec-wrap sec-narrow">
        <div className="text-center max-w-3xl mx-auto sec-hd space-y-3">
          <FaqCoin />
          <SectionLabel n="08">FAQ</SectionLabel>
          <h2 className="sec-title">Questions</h2>
          <p className="text-slate-300 text-sm sm:text-base">Doubts about registering, the website or the fest, answered.</p>
        </div>
        <div className="space-y-3">
          {faqs.map((f, i) => {
            const on = open === i;
            return (
              <div key={f.q} className={`faq-item ${on ? 'is-open' : ''}`}>
                <button
                  type="button"
                  className="faq-q w-full flex items-center gap-4 sm:gap-6 text-left px-5 sm:px-7 py-5"
                  aria-expanded={on}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => setOpen(on ? -1 : i)}
                >
                  <span className="faq-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex-1 font-semibold text-[15px] sm:text-lg text-slate-100">{f.q}</span>
                  <span className="faq-key" aria-hidden="true"><i /><i /></span>
                </button>
                <div id={`faq-a-${i}`} role="region" className="faq-a">
                  <div className="overflow-hidden">
                    <p className="pl-[4.75rem] sm:pl-[6.35rem] pr-5 sm:pr-16 pb-6 text-sm sm:text-[15px] leading-relaxed text-slate-300">{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PrizePoolSection() {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  const TARGET = 100000;
  // counts up once per browser session; after that the final figure just shows
  // the figure is written straight into its text while it counts (a React update every frame re-drew the whole
  // section, star, rings and cards, 40 times over: the lag on the first visit); only "done" goes through React
  const startAt = countedUp.has('pool:overall') ? TARGET : 0;
  const [done, setDone] = useState(startAt >= TARGET);
  const numRef = useRef<HTMLSpanElement>(null);
  const setCount = (v: number) => {
    if (numRef.current) numRef.current.textContent = '₹' + v.toLocaleString('en-IN');
    if (v >= TARGET) setDone(true);
  };

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The count runs the first time the section is on screen (from ₹0 up to ₹1,00,000), once per visit; after
    // that the section shows the final figure.
    let raf = 0, safety = 0, running = false, inView = false;
    const run = () => {
      if (running || page2.hidden || page2.restHidden) return;
      running = true;
      setShown(true);
      cancelAnimationFrame(raf);
      if (reduce || countedUp.has('pool:overall')) { setCount(TARGET); return; }
      markCounted('pool:overall');
      const DUR = 650, t0 = performance.now();   // a fast count that eases into the final figure
      const tick = (now: number) => {
        const p = Math.min((now - t0) / DUR, 1);
        setCount(Math.round(TARGET * (1 - Math.pow(1 - p, 4))));   // easeOutQuart
        if (p < 1) raf = requestAnimationFrame(tick); else setCount(TARGET);
      };
      raf = requestAnimationFrame(tick);
      // Safety net: if rAF is throttled (e.g. backgrounded), land on the final value.
      clearTimeout(safety);
      safety = window.setTimeout(() => setCount(TARGET), DUR + 600);
    };
    // in view: 30% of the section showing (it runs once; scrolling away and back does not replay it). The section
    // can come into view while the techno-fest page is still sliding in (run() waits then), so until it has run it
    // checks again a few times a second instead of waiting for the next crossing.
    const io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      inView = e.intersectionRatio >= 0.3;
      if (inView) run();
    }, { threshold: [0, 0.3] });
    io.observe(node);
    const retry = window.setInterval(() => { if (running) clearInterval(retry); else if (inView) run(); }, 250);
    return () => { io.disconnect(); clearInterval(retry); cancelAnimationFrame(raf); clearTimeout(safety); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  return (
    <section
      ref={ref}
      id="prize-pool"
      aria-label="Overall prize pool: one lakh rupees and above"
      className={`prize-sec relative z-10 overflow-hidden scroll-mt-20 sec-pad px-4 ${shown ? 'prize-in' : 'prize-pre'}`}
    >
      {/* Backdrop: deep space lit softly gold from the centre, where the star sits; faded at the top and bottom so the
          section has no edge */}
      <div className="cz-fade-y absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_26%,rgba(245,185,66,.16)_0%,rgba(168,116,255,.06)_45%,transparent_75%)]" />
      </div>
      <div className="prize-glow absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[min(64vw,540px)] h-[min(64vw,540px)] rounded-full pointer-events-none" aria-hidden="true" />
      {PRIZE_MOTES.map((m, i) => (
        <span key={i} className="prize-mote absolute rounded-full" aria-hidden="true"
          style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size,
                   animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s` }} />
      ))}

      <div className="relative max-w-5xl mx-auto flex flex-col items-center text-center">
        <div className="mb-2 sm:mb-3 space-y-3">
          <SectionLabel>Rewards</SectionLabel>
          <h2 className="sec-title">Prize pool</h2>
        </div>
        {/* A golden star held in two orbits: on reveal the star spins in on a spring and the rings draw themselves,
            then the rings keep circling and the star breathes. Transform / opacity only. */}
        <div className="prize-trophy cz-medal" aria-hidden="true">
          <svg viewBox="0 38 220 140" className="block w-[clamp(140px,22vw,210px)] h-auto overflow-visible">
            <defs>
              <radialGradient id="czMedalGlow"><stop offset="0" stopColor="#ffd35a" stopOpacity=".45" /><stop offset=".6" stopColor="#ffb21e" stopOpacity=".08" /><stop offset="1" stopColor="#ffb21e" stopOpacity="0" /></radialGradient>
              <linearGradient id="czMedalStar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6cf" /><stop offset=".45" stopColor="#ffd35a" /><stop offset=".8" stopColor="#e0a21f" /><stop offset="1" stopColor="#b97910" /></linearGradient>
              <linearGradient id="czMedalShine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
              <clipPath id="czMedalClip"><path d="M110 52 L124.1 90.6 L165.2 92.1 L132.8 117.4 L144.1 156.9 L110 133.8 L75.9 156.9 L87.2 117.4 L54.8 92.1 L95.9 90.6 Z" /></clipPath>
            </defs>
            <circle className="cz-medal-glow" cx="110" cy="105" r="105" fill="url(#czMedalGlow)" />
            <g className="cz-medal-ring cz-medal-ring-a">
              <ellipse cx="110" cy="105" rx="98" ry="30" fill="none" stroke="#ffd35a" strokeOpacity=".55" strokeWidth="1.6" pathLength="100" />
              <circle cx="208" cy="105" r="4.5" fill="#fff6cf" />
            </g>
            <g className="cz-medal-ring cz-medal-ring-b">
              <ellipse cx="110" cy="105" rx="84" ry="24" fill="none" stroke="#cfe0ff" strokeOpacity=".45" strokeWidth="1.2" pathLength="100" />
              <circle cx="26" cy="105" r="3.5" fill="#cfe0ff" />
            </g>
            <g className="cz-medal-star">
              <path d="M110 52 L124.1 90.6 L165.2 92.1 L132.8 117.4 L144.1 156.9 L110 133.8 L75.9 156.9 L87.2 117.4 L54.8 92.1 L95.9 90.6 Z" fill="url(#czMedalStar)" stroke="#fff3b0" strokeWidth="2" strokeLinejoin="round" />
              <path d="M110 70 L118 95 L110 120 L102 95 Z" fill="#fff8de" opacity=".55" />
              <g clipPath="url(#czMedalClip)"><rect className="cz-medal-shine" x="20" y="40" width="40" height="140" fill="url(#czMedalShine)" /></g>
            </g>
            {[[40, 40], [184, 52], [170, 170], [36, 160], [110, 20]].map(([x, y], i) => (
              <path key={i} className="cz-medal-twinkle" style={{ animationDelay: `${i * 0.6}s` }}
                d={`M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6} Z`}
                fill="#fff6cf" />
            ))}
          </svg>
        </div>

        <p className="prize-rise prize-eyebrow mt-3 text-xs sm:text-sm font-mono font-bold tracking-[0.5em] text-amber-300/90 uppercase" style={{ animationDelay: '.1s' }}>
          Reach for the stars
        </p>
        <div className="prize-rise relative" style={{ animationDelay: '.22s' }}>
          <div className="prize-amount gold-text font-black leading-none tracking-tight" style={{ fontSize: 'clamp(3rem, 13vw, 8rem)' }}>
            <span ref={numRef}>{'₹' + startAt.toLocaleString('en-IN')}</span><span className={`prize-plus ${done ? 'prize-plus-on' : ''}`}>+</span>
          </div>
          <span className="prize-heading-sweep" aria-hidden="true" />
        </div>
        <h2 className="prize-rise metal-text font-black uppercase tracking-[0.18em] mt-2" style={{ fontSize: 'clamp(1.1rem, 3.4vw, 2rem)', animationDelay: '.34s' }}>
          Overall Prize Pool
        </h2>

        {/* Hackathon podium: 2nd · WINNER · 3rd */}
        <div className="prize-rise mt-14 sm:mt-16 w-full" style={{ animationDelay: '.5s' }}>
          <div className="flex items-center justify-center gap-3">
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-amber-300" aria-hidden="true"><path d="M8 0C8.6 5.4 10.6 7.4 16 8C10.6 8.6 8.6 10.6 8 16C7.4 10.6 5.4 8.6 0 8C5.4 7.4 7.4 5.4 8 0Z" fill="currentColor" /></svg>
            <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-wide text-amber-300" style={{ fontStretch: '110%' }}>COSMOHACK</h3>
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-amber-300" aria-hidden="true"><path d="M8 0C8.6 5.4 10.6 7.4 16 8C10.6 8.6 8.6 10.6 8 16C7.4 10.6 5.4 8.6 0 8C5.4 7.4 7.4 5.4 8 0Z" fill="currentColor" /></svg>
          </div>
          <div className="mt-6 sm:mt-8 mx-auto w-full max-w-4xl grid grid-cols-3 items-end gap-3 sm:gap-12">
            {[
              { rank: '2ND PLACE', amt: 20000, cls: 'pz-silver', size: 'clamp(1.3rem, 4.1vw, 2.9rem)', lift: '' },
              { rank: 'WINNER', amt: 30000, cls: 'pz-gold', size: 'clamp(1.8rem, 6vw, 4.3rem)', lift: 'pb-4 sm:pb-8' },
              { rank: '3RD PLACE', amt: 10000, cls: 'pz-bronze', size: 'clamp(1.3rem, 4.1vw, 2.9rem)', lift: '' }
            ].map((pz) => (
              <div key={pz.rank} className={`flex flex-col items-center ${pz.lift}`}>
                <span className={`font-plex text-[10px] sm:text-xs font-bold tracking-[0.35em] ${pz.rank === 'WINNER' ? 'text-amber-300' : 'text-slate-300'}`}>{pz.rank}</span>
                <span className="mt-1 mb-2 h-px w-10 sm:w-16 bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" aria-hidden="true" />
                <span className={`${pz.cls} font-black leading-none tabular-nums`} style={{ fontFamily: 'var(--cz-title)', fontSize: pz.size }}>
                  <CountUp id={`pz:${pz.rank}`} value={pz.amt} delay={pz.rank === 'WINNER' ? 0 : 80} dur={550} />
                </span>
              </div>
            ))}
          </div>
          {/* Career opportunity for the hackathon's prize winners: a mission ticket, its stub torn along a dotted line */}
          <div className="mt-10 sm:mt-12 flex justify-center">
            <div className="tk" style={{ ['--tk' as string]: `url(${BASE}assets/ticket.webp)`, ['--tks' as string]: `url(${BASE}assets/ticket-sm.webp)` } as React.CSSProperties}>
              <div className="tk-main">
                <p className="tk-t">Internship opportunities</p>
                <p className="tk-s">For the CosmoHack prize winners</p>
                <dl className="tk-f">
                  <div><dt>Holder</dt><dd>Hackathon winners</dd></div>
                  <div><dt>Class</dt><dd>Internship</dd></div>
                  <div><dt>Issued</dt><dd>Feb 12, 2027</dd></div>
                </dl>
              </div>
              <div className="tk-stub" aria-hidden="true"><span>Admit one</span><span>CH-27-W</span></div>
              <span className="tk-shine" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Technical / non-technical events: each a small orbit of three medal planets, gold, silver and bronze */}
        <div className="prize-rise mt-14 sm:mt-16 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 w-full max-w-3xl" style={{ animationDelay: '.62s' }}>
          {[
            { title: 'Technical events', art: 'tech', note: 'Presentations', c: '#4ea8ff', l: '#a9d4ff', prizes: [5000, 3000, 2000] },
            { title: 'Non-technical events', art: 'fun', note: 'IPL Auction · Photography · Gaming', c: '#e0529c', l: '#ffa8d3', prizes: [1500, 1000, 500] }
          ].map((ev) => (
            <div key={ev.title} className="pz-orbit" style={{ ['--c' as string]: ev.c, ['--l' as string]: ev.l } as React.CSSProperties}>
              <div className="flex items-center justify-center gap-2.5">
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 pz-orbit-spark" aria-hidden="true"><path d="M8 0C8.6 5.4 10.6 7.4 16 8C10.6 8.6 8.6 10.6 8 16C7.4 10.6 5.4 8.6 0 8C5.4 7.4 7.4 5.4 8 0Z" fill="currentColor" /></svg>
                <h3 className="pz-orbit-title">{ev.title}</h3>
              </div>
              <ol className="pz-medals">
                {/* 2nd · 1st · 3rd, the winner raised in the middle */}
                {[1, 0, 2].map((i) => (
                  <li key={i} className={`pz-medal pz-medal-${i + 1}`}>
                    {/* a planet wearing its medal, ribbon in the section's colour (a ready-made picture: cheap to draw) */}
                    <img src={`${BASE}assets/prize-${ev.art}-${i + 1}.webp`} alt="" width={325} height={338} className="pz-planet" decoding="async" draggable={false} />
                    <span className="pz-rank">{['1st', '2nd', '3rd'][i]} prize</span>
                    <span className={`pz-amt ${['pz-gold', 'pz-silver', 'pz-bronze'][i]}`}>
                      <CountUp id={`pz:${ev.title}:${i}`} value={ev.prizes[i]} delay={i * 70} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>

        {/* Quiet footnote, in the same low-key style as "Excludes GST" on the passes */}
        <p className="prize-rise mt-6 max-w-2xl text-[11px] sm:text-xs tracking-wide leading-relaxed text-slate-500" style={{ animationDelay: '.74s' }}>
          The prize pool is not fixed. It may increase or decrease based on registration count and sponsorships, and more prizes and special awards may be added.
        </p>
      </div>
    </section>
  );
}

/* Small L-shaped HUD corner brackets used on the tactical panels. */
// The old HUD corner brackets: gone in the COSMOS look (kept as a no-op so callers need no change).
function HudCorners(_: { accent?: 'cyan' | 'amber' }) {
  return null;
}

/* ============================ APP ================================= */
export default function App() {
  const [activeHero, setActiveHero] = useState<string | null>(heroFromHash);
  const activeHeroRef = useRef(activeHero);
  // after the page switches between home and a world, the planet that was noted glides to its new place
  useLayoutEffect(() => { activeHeroRef.current = activeHero; planetFlight.land(); }, [activeHero]);
  // Certificate and My Pass are their own pages (#certificate, #mypass), so Back/Forward and shared links work.
  // Click: a burst of glitter. A soft flash of light, then a dozen little four-point sparkles in white, gold and the
  // arena colours fly out, twinkle as they go and drift down as they fade, like a sparkler. Transforms and opacity
  // only, one small element per sparkle, gone in under a second (skipped for reduce-motion; fewer on the low tier).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const COLORS = ['#ffffff', '#fff2b0', '#ffd35a', '#f5b942', '#e0529c', '#a874ff', '#4ea8ff', '#cfe0ff'];
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      // buttons: a springy wobble, left then right, settling in the middle
      const btn = (e.target as Element | null)?.closest?.('.cz-btn, .cz-key, .tfb, .tfb-c, .tfb-id, .tfb-lead, .soc-key, .pass-book, .reg-close, .scan-seg, .tl-tab, .guest-arrow');
      if (btn instanceof HTMLElement) {
        btn.classList.remove('cz-wobble');
        void btn.offsetWidth;   // restart it on a quick second press
        btn.classList.add('cz-wobble');
        window.setTimeout(() => btn.classList.remove('cz-wobble'), 1050);
      }
      const low = document.documentElement.classList.contains('tier-low');
      const count = low ? 7 : 13;
      const burst = document.createElement('div');
      burst.className = 'click-burst';
      burst.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      let html = '<span class="cb-flash"></span>';
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
        const d = 22 + Math.random() * 34;
        const size = 5 + Math.random() * 9;
        const c = COLORS[Math.floor(Math.random() * COLORS.length)];
        const dur = 520 + Math.random() * 380;
        html += `<span class="cb-glint" style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;` +
          `--s:${size.toFixed(1)}px;--c:${c};--t:${dur.toFixed(0)}ms;--r:${Math.round(Math.random() * 180)}deg"><i></i></span>`;
      }
      burst.innerHTML = html;
      document.body.appendChild(burst);
      window.setTimeout(() => burst.remove(), 1000);
    };
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onDown);
  }, []);
  const [subPage, setSubPage] = useState<SubPage>(subPageFromHash);
  // With the backend, the last profile is kept on this device until sign-out so My Pass and the header never
  // flash back to "sign in" while the session is being restored or the connection is slow.
  const [profile, setProfile] = useState<Profile | null>(BACKEND_ENABLED ? cachedProfile : currentProfile);
  // Home is two pages: the hero on its own (nothing to scroll to) and, after EXPLORE, the rest of the
  // site starting at the techno-fest headline. 'opening' is the first-time timed transition between them.
  const [homePhase, setHomePhase] = useState<'hero' | 'opening' | 'explored' | 'closing'>('hero');
  // a world or a sub-page in front: the kept home page is hidden too, so nothing measures it on scroll
  page2.hidden = homePhase === 'hero' || !!activeHero || !!subPage;
  page2.restHidden = homePhase !== 'explored' || !!activeHero || !!subPage;
  // Lay the hidden second page out once while the loading / entry screen covers everything, then hide it
  // with its layout kept: the first EXPLORE then has nothing to build.
  const [page2Primed, setPage2Primed] = useState(false);
  useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setPage2Primed(true)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, []);
  const homePhaseRef = useRef(homePhase);
  homePhaseRef.current = homePhase;
  const snapTop = useRef(false);        // jump to the top once the explored layout is in
  const heroSince = useRef(0);          // when the hero page last came up (HOME): scroll momentum right after is ignored
  // Back / Forward (and a typed address) show the page the address names: a sub-page, a leader page or home.
  useEffect(() => {
    const sync = () => {
      setSubPage(subPageFromHash());
      const k = heroFromHash();
      setActiveHero((cur) => {
        if (k !== cur) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        return k;
      });
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', sync); };
  }, []);
  // Leaving a sub-page or a leader page drops its hash so the home page shows again.
  const leaveSubPage = () => {
    if (subPageFromHash() || heroFromHash()) history.pushState(null, '', window.location.pathname + window.location.search);
    setSubPage(null);
  };
  // First visit to each hero plays the transformation sequence (3D assembly + HUD).
  const visitedRef = useRef<Set<string>>(new Set());
  // `intro`: the world's page is up under its entrance film (the page holds still, its content waits).
  // `film`: the film overlay itself (worldIntro.tsx), shown the first time each world is opened.
  const [intro, setIntro] = useState<{ key: string; id: number } | null>(null);
  const [film, setFilm] = useState<{ key: string; id: number; from: FilmFrom } | null>(null);
  const filmSeen = useRef<Set<string>>(new Set());
  const lastTap = useRef({ x: 0, y: 0, t: 0 });
  useEffect(() => {
    const down = (e: PointerEvent) => { lastTap.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    // the pointer heading for a planet or a world's card: buffer that world's film now
    const over = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-orbit-core], [data-film-key]');
      const k = el?.getAttribute('data-orbit-core') || el?.getAttribute('data-film-key');
      if (k) prepWorldFilm(k);
    };
    window.addEventListener('pointerdown', down, { capture: true, passive: true });
    window.addEventListener('pointerover', over, { passive: true });
    return () => { window.removeEventListener('pointerdown', down, { capture: true }); window.removeEventListener('pointerover', over); };
  }, []);
  // Opened from "← SITE" in the admin panel or the scanner: straight onto the home page, no ENTER screen.
  // The music stays off then (it needs the ENTER click to start); the AUDIO pill turns it on.
  const [skipGate] = useState(peekSkipGate);
  useEffect(() => { clearSkipGate(); }, []);
  const [soundEnabled, setSoundEnabled] = useState(!skipGate);
  // Entry screen: its click is the user gesture browsers require before any audio can play.
  const [gate, setGate] = useState<'show' | 'leaving' | 'gone'>(skipGate ? 'gone' : 'show');
  // Build the heavy 3D scene just after the entry screen has painted, so the logo
  // appears instantly instead of waiting behind the scene construction. A timer (not
  // requestAnimationFrame) is used so it also fires on a hidden/background tab.
  const [mount3D, setMount3D] = useState(false);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);   // home hero "COSMOS'27"
  const rosterRef = useRef<HTMLElement>(null);   // the worlds section, where the particle swarm runs
  const burstRef = useRef<HTMLDivElement>(null);           // the title that flies in on ENTER
  useEffect(() => {
    // The entry insignia's onLoad mounts the 3D scene once the logo has painted, so the
    // heavy scene build never delays the ENTER button. This is only a fallback.
    const id = window.setTimeout(() => setMount3D(true), 1400);
    return () => clearTimeout(id);
  }, []);
  // Loading order, so nothing janks in front of the user: the static HTML splash (logo + title,
  // no JS needed) stays up while the insignia is decoded AND the heavy 3D scene is built behind it.
  // Only then does the entry screen reveal, with the logo and title rising together, and ENTER
  // finds the scene already built — no build work lands on top of an animation.
  const [logoReady, setLogoReady] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const gateReady = logoReady && sceneReady && assetsReady;
  // Opened from "← SITE" or Back from the scanner / admin panel: no loading screen, but the 3D arena takes a moment to
  // build, so a short cover (insignia and a light bar) hides the bare page until it is ready. At least 0.5 s so it
  // never flashes, at most 3 s.
  const [coverUp, setCoverUp] = useState(skipGate);
  const coverFrom = useRef(performance.now());
  useEffect(() => {
    if (!coverUp) return;
    if (sceneReady) {
      const id = window.setTimeout(() => setCoverUp(false), Math.max(150, 500 - (performance.now() - coverFrom.current)));
      return () => clearTimeout(id);
    }
    const cap = window.setTimeout(() => setCoverUp(false), 3000);
    return () => clearTimeout(cap);
  }, [coverUp, sceneReady]);
  const [coverGone, setCoverGone] = useState(!skipGate);
  useEffect(() => { if (!coverUp && !coverGone) { const id = window.setTimeout(() => setCoverGone(true), 700); return () => clearTimeout(id); } }, [coverUp, coverGone]);
  useEffect(() => {
    const im = new Image();
    im.src = BASE + 'assets/cosmos-mark.webp';
    const ready = () => setLogoReady(true);
    im.decode().then(ready, ready);
    const id = window.setTimeout(ready, 1500);   // never hold the page on a slow network
    // Everything else the site shows, fetched and decoded behind the loading screen too: the web fonts and the
    // page's pictures (the leaders, the roster wall, the college logo), so no text reflows and no picture pops in
    // later. Capped at 4 s so a slow network never holds the page.
    const decode = (f: string) => { const i = new Image(); i.src = BASE + f; return i.decode().catch(() => undefined); };
    let assetsDone = false;
    const assetsOk = () => { if (!assetsDone) { assetsDone = true; setAssetsReady(true); } };
    Promise.all([
      document.fonts?.ready.catch(() => undefined),
      ...['assets/kpr-hd.png',
        ].map(decode)
    ]).then(assetsOk, assetsOk);
    const assetsCap = window.setTimeout(assetsOk, 4000);
    setMount3D(true);
    setSceneReady(true);                         // no 3D scene to build: the flat backdrop is ready at once
    const sceneFallback = window.setTimeout(() => setSceneReady(true), 12000);   // no WebGL / hidden tab: never hold the page longer (the scene calibrates itself before this)
    return () => { clearTimeout(id); clearTimeout(sceneFallback); clearTimeout(assetsCap); };
  }, []);
  // The HTML intro (index.html) shows for at least INTRO_MIN, and keeps spinning until the logo and
  // 3D scene are ready. Then it fades out and the entry screen starts its own reveal.
  const gateGalaxyRef = useRef<HTMLDivElement>(null);
  const [introDone, setIntroDone] = useState(() => !document.getElementById('splash'));
  useEffect(() => {
    if (!gateReady) return;
    const s = document.getElementById('splash');
    if (!s) { setIntroDone(true); return; }
    const INTRO_MIN = 2300;   // long enough to watch the black hole form
    const started = (window as Window & { __introStart?: number }).__introStart ?? 0;
    const wait = Math.max(0, INTRO_MIN - (performance.now() - started));
    let removeId = 0, revealId = 0;
    const outId = window.setTimeout(() => {
      s.classList.add('sp-out');
      revealId = window.setTimeout(() => {   // as the black hole bursts: its canvas moves behind the logo, which rises out of the flash
        setIntroDone(true);
      }, 480);
      removeId = window.setTimeout(() => s.remove(), 900);
    }, wait);
    return () => { clearTimeout(outId); clearTimeout(removeId); clearTimeout(revealId); };
  }, [gateReady]);
  // The canvas belongs to the page, not to React: whenever the entry screen is up, make sure it is there and running.
  useEffect(() => {
    const galaxy = (window as GalaxyWindow).__galaxy, box = gateGalaxyRef.current;
    if (!introDone || !galaxy || !box) return;
    if (galaxy.canvas.parentElement !== box) box.appendChild(galaxy.canvas);
    galaxy.show();
  }, [introDone]);
  // Becomes true as the entry screen starts to open: resumes the 3D scene and eases the site in.
  const [entered, setEntered] = useState(skipGate);
  useEffect(() => installSmoothWheel(), []);
  // ?fps in the address: a small frame-rate readout (bottom left) to check smoothness on a real device.
  // FPS over the last half second, and the slowest frame of the last switch between home and the techno-fest page.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('fps')) return;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;padding:6px 9px;font:700 12px/1.35 ui-monospace,monospace;' +
      'color:#e2e8f4;background:rgba(0,0,0,.78);border:1px solid #c2cce3;pointer-events:none;white-space:pre';
    document.body.appendChild(box);
    let raf = 0, last = performance.now(), n = 0, acc = 0, worst = 0, sw: { n: number; t: number; worst: number } | null = null;
    let lastSwitch = '–';
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = t - last;
      last = t;
      n++; acc += dt; worst = Math.max(worst, dt);
      const gliding = tfDrive.on || sceneGate.glide;
      if (gliding) { sw ??= { n: 0, t: 0, worst: 0 }; sw.n++; sw.t += dt; sw.worst = Math.max(sw.worst, dt); }
      else if (sw) { lastSwitch = `${Math.round((1000 * sw.n) / sw.t)} fps, slowest ${Math.round(sw.worst)} ms`; sw = null; }
      if (acc >= 500) {
        box.textContent = `${Math.round((1000 * n) / acc)} fps (slowest ${Math.round(worst)} ms)\nlast switch: ${lastSwitch}\n${innerWidth}×${innerHeight} @${devicePixelRatio}x ${document.documentElement.className.match(/tier-\w+/)?.[0] ?? ''}`;
        n = 0; acc = 0; worst = 0;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); box.remove(); };
  }, []);
  // Which event's briefing a leader page shows (its tabs); back to the first on every leader.
  const [evTab, setEvTab] = useState(0);
  // one piece in each section is lit as it arrives on screen: a sweep of light crosses it once ([data-focal] → .is-lit)
  useEffect(() => {
    if (homePhase !== 'explored' || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.intersectionRatio >= 0.7) e.target.classList.add('is-lit'); else if (!e.isIntersecting) e.target.classList.remove('is-lit');
    }), { threshold: [0, 0.7] });
    document.querySelectorAll('[data-focal]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [homePhase]);
  // the home page's worlds stage: which world the scroll is on, and a jump to one
  const rosterStageRef = useRef<HTMLDivElement>(null);
  const [rosterIdx, setRosterIdx] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      // not while a home ↔ fest switch glides: measuring the stage every frame of the glide made the browser lay the
      // page out again on each frame (the lag at the start of the switch); the scroll that lands it reads it
      if (document.documentElement.classList.contains('cz-glide') || page2.restHidden) return;
      const el = rosterStageRef.current;
      if (!el || !el.offsetHeight) return;
      const pin = 80, n = STAGE_ORDER.length, total = el.offsetHeight - (window.innerHeight - pin);
      const p = Math.min(1, Math.max(0, (pin - el.getBoundingClientRect().top) / Math.max(1, total)));
      const i = Math.round(p * (n - 1));
      setRosterIdx((c) => (c === i ? c : i));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    read();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, [homePhase]);
  const pickWorld = useCallback((i: number) => {
    const el = rosterStageRef.current;
    if (!el) return;
    const pin = 80, n = STAGE_ORDER.length, total = el.offsetHeight - (window.innerHeight - pin);
    const top = el.getBoundingClientRect().top + window.scrollY - pin;
    window.scrollTo({ top: top + (i / (n - 1)) * total, behavior: 'smooth' });
  }, []);
  useEffect(() => installWorldSteps(() => rosterStageRef.current, STAGE_ORDER.length), []);
  useEffect(() => { setEvTab(0); }, [activeHero]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // The phone menu: the page behind it stays put while it is open (a swipe on the menu used to scroll the site
  // underneath), and Escape or a tap outside it closes it.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    lockUserScroll('menu', true);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { lockUserScroll('menu', false); window.removeEventListener('keydown', onKey); };
  }, [mobileMenuOpen]);
  // Header is see-through at the very top and gains a dark background once the page scrolls.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    // only told to React when it changes (React's own "same value" skip can still re-render the whole page once,
    // which on a phone was the biggest cost of scrolling); not while a switch glides (a re-render of the whole page
    // mid-glide was a hitch), the scroll that lands it updates it
    let was: boolean | null = null;
    const onScroll = () => {
      if (document.documentElement.classList.contains('cz-glide')) return;
      const now = window.scrollY > 24;
      if (now !== was) { was = now; setScrolled(now); }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(false);

  /* ---- content from the admin panel ---- */
  const [contentRev, setContentRev] = useState(0);   // bumped after admin event edits are applied, to re-render (memoised sections get it as a prop)
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  // the arena's announcement board shows the same list
  useEffect(() => {
    boardFeed.items = announcements.map((a) => ({
      message: a.message,
      date: new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()
    }));
    boardFeed.redraw?.();
  }, [announcements]);
  useEffect(() => {
    recordVisit();
    if (BACKEND_ENABLED) return;   // the shared copies are loaded below
    const overrides = listOverrides();
    if (Object.keys(overrides).length) { applyOverrides(overrides); setContentRev((r) => r + 1); }
    setAnnouncements(listAnnouncements().filter((a) => a.active));
  }, []);

  /* ---- Google sign-in and shared data (only when the Supabase backend is configured) ---- */
  // Starts once the entry screen is gone, so the backend never competes with the first load.
  const backendOn = BACKEND_ENABLED && gate === 'gone';
  useEffect(() => { if (gate === 'gone') markEntered(); }, [gate]);   // past ENTER: later loads get the short cover
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(!BACKEND_ENABLED);
  useEffect(() => {
    if (!backendOn) return;
    return watchUser((u) => {
      setAuthUser(u);
      if (!u) { setProfile(null); clearLocalSession(); setAuthReady(true); return; }
      setProfile((cur) => (cur && cur.email === u.email ? cur : null));   // never show another account's profile
      // A failed lookup (bad signal) keeps what is on screen; only a real "no profile yet" or sign-out clears it.
      fetchMyProfile(u.uid).then((p) => { cacheProfile(p); setProfile(p); }, () => {}).finally(() => setAuthReady(true));
    });
  }, [backendOn]);
  useEffect(() => {
    if (!backendOn) return;
    remoteOverrides().then((o) => { if (Object.keys(o).length) { applyOverrides(o); setContentRev((r) => r + 1); } }, () => {});
    remoteAnnouncements().then((a) => setAnnouncements(a.filter((x) => x.active)), () => {});
  }, [backendOn]);

  const [formData, setFormData] = useState({
    pass: 'hackathon' as PassId,
    day: 0,
    events: [] as string[],   // booked up front on the One-Day and Two-Day passes
    teamSize: 3,
    teamName: '',
    // Members 2–4 of a hackathon team (3 or 4 in all), added by Cosmos ID + name. The leader is the signed-in user.
    members: [{ id: '', name: '' }, { id: '', name: '' }, { id: '', name: '' }]
  });
  const teamMembers = formData.members.slice(0, formData.teamSize - 1);
  // Live check for each teammate row (ID format, exists, name matches, no repeats).
  // With the backend connected the server does the check (it alone knows who exists and who is already in a
  // team, and it never reveals anyone's details); without it, the browser-only demo check is used.
  const [remoteChecks, setRemoteChecks] = useState<(MemberCheck | null)[]>([]);
  const memberKey = JSON.stringify(teamMembers);
  const teamPassId = passById(formData.pass).team ? formData.pass : null;
  useEffect(() => {
    if (!BACKEND_ENABLED || !profile || !teamPassId || !isRegisterOpen) return;
    const rows = teamMembers.map((m) => ({ id: m.id.trim().toUpperCase(), name: normalizeName(m.name) }));
    const filled = rows.map((r, i) => (r.id || r.name ? i : -1)).filter((i) => i >= 0);
    if (!filled.length) { setRemoteChecks([]); return; }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      checkTeamMembers(teamPassId, filled.map((i) => rows[i])).then(
        (res) => {
          if (cancelled) return;
          const out: (MemberCheck | null)[] = rows.map(() => null);
          filled.forEach((rowIndex, k) => { out[rowIndex] = res[k]; });
          setRemoteChecks(out);
        },
        () => { if (!cancelled) setRemoteChecks([]); }
      );
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [memberKey, teamPassId, profile?.id, isRegisterOpen]);   // eslint-disable-line react-hooks/exhaustive-deps
  const memberChecks: (MemberCheck | null)[] = teamMembers.map((m, i) => {
    if (!m.id.trim() && !m.name.trim()) return null;
    if (BACKEND_ENABLED) return remoteChecks[i] ?? null;
    const others = [profile?.id ?? '', ...teamMembers.slice(0, i).map((o) => o.id.trim())];
    return checkMember(m.id.trim(), m.name, others);
  });
  const pass = passById(formData.pass);
  const pt = THEME[pass.theme];
  const passQty = pass.team ? formData.teamSize : 1;
  const passTotal = pass.price * passQty;
  const passValid = pass.pickDay ? `${FEST_DAYS[formData.day]} ONLY` : pass.valid;

  const active = heroByKey(activeHero);
  // home is built the first time it is shown and then kept while worlds open (a sub-page such as Food still replaces it)
  const homeSeen = useRef(false);
  if (subPage) homeSeen.current = false;
  else if (!active) homeSeen.current = true;
  // closed from the admin panel (site switches); an admin in this tab can still register people
  const regClosed = !siteStatus.registrationsOpen && !siteStatus.staff;
  // Theme of the register popup's frame: the leader page's colours on the "get your ID first" screen.
  // Content waits for the armour to lock in on a first visit; otherwise it just eases in.
  const introPlaying = !!intro && !!active && intro.key === active.key;
  // While a leader's transformation sequence plays, the page stays put (no scrolling ahead) and the event details
  // below wait; they come in once the leader is assembled.
  useEffect(() => {
    if (!introPlaying) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    lockUserScroll('intro', true);
    return () => lockUserScroll('intro', false);
  }, [introPlaying]);
  const introDelay = (extra: number) => `${0.05 + extra}s`;   // under a film the page's entrance is held (wi-hold) and runs as the film lands
  const t = THEME[active ? active.theme : 'amber'];

  /* ---- which home section is on screen (drives the phone bar's lit tab) ---- */
  const [navSection, setNavSection] = useState<'home' | 'leaders' | 'passes' | 'contact'>('home');
  const navLockUntil = useRef(0);   // after a tap, the tapped tab stays lit while the page glides there
  const markNav = useCallback((s: 'home' | 'leaders' | 'passes' | 'contact') => {
    navLockUntil.current = performance.now() + 1600;
    setNavSection(s);
  }, []);
  useEffect(() => {
    if (activeHero || subPage || gate !== 'gone') return;
    // Two rect reads and a no-op setState when nothing changed, so it is cheap to run on every scroll event.
    const update = () => {
      if (performance.now() < navLockUntil.current || document.documentElement.classList.contains('cz-glide')) return;
      if (page2.hidden || page2.restHidden) { setNavSection('home'); return; }
      const mid = window.innerHeight * 0.5;
      const rect = (id: string) => document.getElementById(id)?.getBoundingClientRect();
      const ps = rect('passes'), rs = rect('roster'), cs = rect('contact');
      // the passes / contact while they fill the middle of the screen; elsewhere past the passes it is the home page
      setNavSection(cs && cs.top <= mid && cs.bottom > mid ? 'contact'
        : ps && ps.top <= mid && ps.bottom > mid ? 'passes' : ps && ps.bottom <= mid ? 'home' : rs && rs.top <= mid ? 'leaders' : 'home');
    };
    // at most once per frame (a transition scrolls every frame; several scroll events would each force a layout)
    let navRaf = 0;
    const onScroll = () => { if (!navRaf) navRaf = requestAnimationFrame(() => { navRaf = 0; update(); }); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    // Re-check just after a tap's lock ends, since the glide's last scroll event may fall inside it.
    const settle = window.setInterval(update, 700);
    update();
    return () => {
      cancelAnimationFrame(navRaf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', update);
      clearInterval(settle);
    };
  }, [activeHero, subPage, gate]);

  /* ---- navigation ---- */
  const switchTok = useRef(0);
  const startFilm = useCallback((key: string, at?: DOMRect) => {
    filmSeen.current.add(key);
    prepWorldFilm(key);
    const tap = lastTap.current, recent = performance.now() - tap.t < 1500;
    const from: FilmFrom = at ? { x: at.left + at.width / 2, y: at.top + at.height / 2, r: Math.max(18, Math.min(at.width, at.height) / 2) }
      : recent ? { x: tap.x, y: tap.y, r: 26 } : { x: window.innerWidth / 2, y: window.innerHeight / 2, r: 40 };
    setMobileMenuOpen(false);
    setFilm({ key, id: Date.now(), from });
  }, []);
  const goHero = useCallback((key: string) => {
    const cur = activeHeroRef.current;
    // the first time a world is opened (this visit), its entrance film plays and the page opens under it
    if (filmWanted() && !filmSeen.current.has(key) && heroByKey(key) && !filmRef.current) { startFilm(key); return; }
    switchTok.current++;
    // switching worlds: straight from one world's page to the next, its planet stepping out as the next one steps in
    if (cur && cur !== key) {
      planetFlight.swap(cur, key);
      goHeroRef.current(key, undefined, true);
      return;
    }
    goHeroRef.current(key);
  }, []);
  const flyOut = (key: string, dur?: number, swapping = false) => {
    if (!swapping) planetFlight.capture(key, 'in', { dur });   // from its orbit on the home page, if it is on screen
    stopSwitch();
    visitedRef.current.add(key);   // (the 3D transformation sequence is gone with the 3D scene)
    setActiveHero(key);
    // its own history entry (#nebula …): Back returns to wherever the visitor came from
    if (window.location.hash !== `#${key}`) history.pushState(null, '', `#${key}`);
    setSubPage(null);
    setMobileMenuOpen(false);
    // instantly: the page's content changes anyway, and a smooth scroll still running would drag a quick next
    // jump (PASSES, LEADERS …) away from where it landed
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };
  const goHeroRef = useRef<(key: string, dur?: number, swapping?: boolean) => void>(flyOut);
  const filmRef = useRef(film);
  filmRef.current = film;
  // once the site is open and quiet, the films are fetched ahead (whole on a laptop; only their headers on a
  // phone or a data saver, where they finish loading when a planet is touched)
  useEffect(() => {
    if (gate !== 'gone' || !filmWanted()) return;
    const lite = window.matchMedia('(max-width: 820px)').matches || document.documentElement.classList.contains('tier-low');
    const id = window.setTimeout(() => HEROES.forEach((h) => prepWorldFilm(h.key, !lite)), 3500);
    return () => clearTimeout(id);
  }, [gate]);
  goHeroRef.current = flyOut;
  const goHome = useCallback(() => {
    switchTok.current++;
    if (activeHeroRef.current) planetFlight.capture(activeHeroRef.current, 'out');   // back to its orbit
    markNav('home');
    setActiveHero(null);
    leaveSubPage();
    setMobileMenuOpen(false);
    setHomePhase('hero');
    heroSince.current = performance.now();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);
  // EXPLORE (button or scrolling down on the hero): every time, a timed transition (hero lifts away,
  // arena dims, the headline assembles). Only reduced-motion users jump straight there.
  const earlyGlide = useRef<{ stop: () => void; land: () => void; landed: boolean } | null>(null);
  const explore = useCallback(() => {
    if (homePhaseRef.current !== 'hero') return;   // never while a switch is already running
    const reduce = !exploreGlides();
    if (reduce) {
      snapTop.current = true;
      setHomePhase('explored');
      return;
    }
    if (tfDrive.on) return;
    tfDrive.on = true;
    // the pages set off at once; the app catches up two frames later, while they are already moving on their own
    const early = { landed: false, stop: () => {}, land: () => { early.landed = true; } };
    early.stop = glidePages(true, () => early.land());
    earlyGlide.current = early;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (earlyGlide.current === early) setHomePhase('opening'); }));
  }, []);
  // Anything that needs a section past the hero switches to the explored page first (no animation).
  // A tap during a running switch (EXPLORE or its reverse) ends that switch at once on the explored page, so the
  // switch's own scrolling cannot carry on and pull the page away from where the tap is going.
  const toExplored = useCallback(() => {
    snapTop.current = false;
    setHomePhase((ph) => (ph === 'hero' || ph === 'opening' || ph === 'closing' ? 'explored' : ph));
  }, []);
  const stopSwitch = useCallback(() => {
    const ph = homePhaseRef.current;
    if (ph === 'opening' || ph === 'closing') { snapTop.current = false; setHomePhase('explored'); }
  }, []);
  // A header jump runs right after the render that brings its section on screen, before the browser paints,
  // so the page in between (the techno-fest page, a leader page) never flashes up first.
  const pendingJump = useRef<(() => void) | null>(null);
  const [, setJumpTick] = useState(0);
  const queueJump = useCallback((fn: () => void) => {
    pendingJump.current = fn;
    setJumpTick((n) => n + 1);
  }, []);
  useLayoutEffect(() => {
    if (!pendingJump.current) return;
    const fn = pendingJump.current;
    pendingJump.current = null;
    fn();
  });
  const goSubPage = useCallback((page: 'certificate' | 'mypass' | 'food') => {
    stopSwitch();
    setActiveHero(null);
    setMobileMenuOpen(false);
    setIsRegisterOpen(false);
    if (window.location.hash !== `#${page}`) history.pushState(null, '', `#${page}`);
    setSubPage(page);
    window.scrollTo({ top: 0 });
  }, []);
  const goCertificate = useCallback(() => goSubPage('certificate'), [goSubPage]);
  const goMyPass = useCallback(() => goSubPage('mypass'), [goSubPage]);
  const goFood = useCallback(() => goSubPage('food'), [goSubPage]);
  // The passes section lives on the home page, so leave any hero page first.
  const goPasses = useCallback(() => {
    markNav('passes');
    setActiveHero(null);
    leaveSubPage();
    setMobileMenuOpen(false);
    toExplored();
    queueJump(() => jumpTo(document.getElementById('passes')));
  }, [toExplored, queueJump]);

  // Contact sits on the home page (techno-fest part), so leave any hero / sub page first.
  const goContact = useCallback(() => {
    markNav('contact');
    setActiveHero(null);
    leaveSubPage();
    setMobileMenuOpen(false);
    toExplored();
    queueJump(() => jumpTo(document.getElementById('contact')));
  }, [toExplored, queueJump]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Leaders list sits on the home page too, so leave any hero page first (phone action bar).
  const goRoster = useCallback(() => {
    markNav('leaders');
    setActiveHero(null);
    leaveSubPage();
    setMobileMenuOpen(false);
    toExplored();
    queueJump(() => jumpTo(document.getElementById('roster')));
  }, [toExplored, queueJump]);

  const warmed = useRef(false);
  useEffect(() => {
    if (warmed.current || gate !== 'gone' || homePhase !== 'hero' || activeHero || subPage || reducedMotion()) return;
    const id = window.setTimeout(() => { warmed.current = true; warmTechnoPage(); }, 350);
    return () => clearTimeout(id);
  }, [gate, homePhase, activeHero, subPage]);
  // a header click in the two frames before the app has caught up: drop the glide that had set off
  useLayoutEffect(() => {
    if (homePhase === 'opening' || !earlyGlide.current) return;
    earlyGlide.current.stop();
    earlyGlide.current = null;
    tfDrive.on = false;
  }, [homePhase, activeHero, subPage]);
  // EXPLORE: the two pages glide up together (glidePages). Scrolling input is held until it lands; then the hero page is
  // dropped and the techno-fest page takes its place at the top, exactly where the glide left it.
  useLayoutEffect(() => {
    if (homePhase !== 'opening') return;
    // the scroll that started the switch counts as input too: its momentum may still be coming
    let lastInput = performance.now();
    const block = (e: Event) => { lastInput = performance.now(); if (e.cancelable) e.preventDefault(); };
    window.addEventListener('wheel', block, { passive: false });
    window.addEventListener('touchmove', block, { passive: false });
    sceneGate.glide = true;
    const land = () => {
      tfDrive.on = false;
      snapTop.current = true;
      // A hard scroll is still sending momentum: keep the techno-fest page at its top until it dies down.
      holdScrollMomentum(lastInput);
      setHomePhase('explored');
    };
    const early = earlyGlide.current;
    earlyGlide.current = null;
    let stop = () => {};
    if (!early) stop = glidePages(true, land);
    else { stop = early.stop; if (early.landed) land(); else early.land = land; }
    lockUserScroll('switch', true);   // a touchpad swipe can't be cancelled event by event: lock scrolling itself
    // runs as the landed page is put in place, before it is painted, so the hand-over never shows
    return () => {
      stop();
      tfDrive.on = false;
      sceneGate.glide = false;
      lockUserScroll('switch', false);
      window.removeEventListener('wheel', block);
      window.removeEventListener('touchmove', block);
    };
  }, [homePhase]);
  // On the hero page a deliberate scroll down opens the site too (most visitors try to scroll before
  // they spot a button): wheel / touchpad past a small threshold, a swipe up, or ↓ / PageDown / Space.
  // On a phone whose hero is taller than the screen, it waits until the hero has been scrolled through.
  const exploreRef = useRef(explore);
  exploreRef.current = explore;
  const modalOpenRef = useRef(false);
  modalOpenRef.current = isRegisterOpen || mobileMenuOpen;
  useEffect(() => {
    if (homePhase !== 'hero' || activeHero || subPage || gate !== 'gone') return;
    const atBottom = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    // Ignore the first moment after HOME: a touchpad's leftover momentum from scrolling down the site would
    // otherwise land on the hero and start EXPLORE straight away.
    // Also quiet for the first moment after this page comes up at all (just after ENTER): a Space held to enter, or
    // wheel / touchpad momentum from the entry screen, must not carry straight on into EXPLORE.
    const armedAt = performance.now();
    const go = () => { if (!modalOpenRef.current && performance.now() - Math.max(heroSince.current, armedAt) > 450) exploreRef.current(); };
    let acc = 0, accTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY <= 0 || !atBottom()) { acc = 0; return; }
      acc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      clearTimeout(accTimer);
      accTimer = window.setTimeout(() => { acc = 0; }, 350);
      if (acc > 60) { acc = 0; go(); }
    };
    let startY: number | null = null;
    const onTouchStart = (e: TouchEvent) => { startY = e.touches[0]?.clientY ?? null; };
    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || !atBottom()) return;
      if (startY - (e.touches[0]?.clientY ?? startY) > 60) { startY = null; go(); }
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select, button, a, [contenteditable]') && e.key === ' ') return;
      if (e.repeat) return;   // a key held down (auto-repeat) is not a deliberate "scroll on"
      if (['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key) && atBottom()) { e.preventDefault(); go(); }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(accTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [homePhase, activeHero, subPage, gate]);

  // The way back: at the very top of the explored page, a deliberate scroll up (wheel / touchpad past a
  // small threshold, a swipe down, or ↑ / PageUp / Home) returns to the hero page. A short grace period
  // after arriving keeps leftover momentum from bouncing straight back.
  const goHomeRef = useRef(goHome);
  goHomeRef.current = goHome;
  const exploredSince = useRef(0);
  useEffect(() => {
    if (homePhase !== 'explored' || activeHero || subPage) return;
    exploredSince.current = performance.now();
    const atTop = () => window.scrollY <= 2;
    const back = () => {
      if (modalOpenRef.current || sceneGate.gliding || performance.now() - exploredSince.current < 450) return;
      // The reverse of EXPLORE (see the 'closing' effect); phones / tablets and reduced motion switch at once.
      if (!backGlides()) { goHomeRef.current(); return; }
      tfDrive.on = true;
      setHomePhase('closing');
    };
    // One upward swipe is enough: the swipe is counted from where it started, so one that carries the page up to
    // the top and keeps going past it by a little returns home (it used to count only what came after the top was
    // reached, and a touchpad swipe had mostly run out by then, so it took two or three swipes).
    let acc = 0, from = -1, accTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY >= 0) { acc = 0; from = -1; return; }
      if (from < 0) from = window.scrollY;
      acc -= e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      clearTimeout(accTimer);
      accTimer = window.setTimeout(() => { acc = 0; from = -1; }, 350);
      // started at the top: a short push; reached it on the way: the swipe went on 90 px past it
      if (atTop() && acc - from > (from <= 2 ? 50 : 90)) { acc = 0; from = -1; back(); }
    };
    let startY: number | null = null;
    const onTouchStart = (e: TouchEvent) => { startY = atTop() ? e.touches[0]?.clientY ?? null : null; };
    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || !atTop()) return;
      if ((e.touches[0]?.clientY ?? startY) - startY > 45) { startY = null; back(); }
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]')) return;
      if (['ArrowUp', 'PageUp', 'Home'].includes(e.key) && atTop()) back();
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(accTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [homePhase, activeHero, subPage]);

  // Reverse of EXPLORE (scrolling up at the top of the techno-fest page): the same glide, backwards.
  useLayoutEffect(() => {
    if (homePhase !== 'closing') return;
    // the scroll that started the switch counts as input too: its momentum may still be coming
    let lastInput = performance.now();
    const block = (e: Event) => { lastInput = performance.now(); if (e.cancelable) e.preventDefault(); };
    window.addEventListener('wheel', block, { passive: false });
    window.addEventListener('touchmove', block, { passive: false });
    sceneGate.glide = true;
    const stop = glidePages(false, () => {
      heroSince.current = performance.now();
      holdScrollMomentum(lastInput);
      setHomePhase('hero');
    });
    lockUserScroll('switch', true);   // a touchpad swipe can't be cancelled event by event: lock scrolling itself
    // runs as the landed page is put in place, before it is painted, so the hand-over never shows
    return () => {
      stop();
      tfDrive.on = false;
      sceneGate.glide = false;
      lockUserScroll('switch', false);
      window.removeEventListener('wheel', block);
      window.removeEventListener('touchmove', block);
    };
  }, [homePhase]);
  // The explored layout drops the hero, so the techno-fest section moves to the top of the page:
  // jump there before the browser paints, so the view does not move.
  // Back on the hero page: no fade or dimming may be left over from a switch (even an interrupted one).
  useLayoutEffect(() => {
    if (homePhase !== 'hero') return;
    tfDrive.on = false;
    sceneGate.glide = false;
    sceneGate.scroll = false;   // the explored page idles the 3D while it covers the screen; the hero needs it
    pageVar('--hero-out', '0');
    pageVar('--scene-dim', '0');
  }, [homePhase]);
  useLayoutEffect(() => {
    if (homePhase === 'explored' && snapTop.current) {
      snapTop.current = false;
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [homePhase]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    audioFX.setMuted(!next);
    if (next) audioFX.start();
  };

  // The ENTER click is the user gesture browsers require before audio can play.
  // Sequence (~2.3s): the insignia grows broad, dissolves into an COSMOS'27 title,
  // then the backdrop opens onto the arena. A ref guards against double activation.
  const enteringRef = useRef(false);
  const launchingRef = useRef(false);   // LAUNCH gauge running
  const enterSite = useCallback(() => {
    if (enteringRef.current) return;
    enteringRef.current = true;
    setMount3D(true);   // tapped before the scene was built: start it now, under the ENTER hold
    audioFX.setMuted(false);
    setSoundEnabled(true);
    audioFX.start();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setEntered(true);
      setGate('gone');
      return;
    }
    // Sequence: the big COSMOS'27 appears and HOLDS on the dark backdrop for ~1s, then
    // flies down and lands exactly on the home hero title (FLIP) as the backdrop opens.
    const HOLD = 1000, APPEAR = 400, FLY = 900;   // the logo holds on black for a beat, then flies home
    setGate('leaving');
    const hero = heroTitleRef.current, burst = burstRef.current;
    // Weak devices skip the title's flight: the home renders while the entry screen simply fades, so the
    // render work never lands in the middle of a moving animation (which is what read as lag).
    const weak = document.documentElement.classList.contains('tier-low');
    if (!hero || !burst || weak) { setEntered(true); setTimeout(() => setGate('gone'), 400); return; }
    // Measure the landing target now (the home hero title is already in the DOM behind the gate).
    burst.style.transition = 'none';
    burst.style.transform = 'none';
    burst.style.opacity = '0';
    void burst.offsetWidth;
    const h = hero.getBoundingClientRect(), b = burst.getBoundingClientRect();
    const scale = h.height / b.height;
    const dx = (h.left + h.width / 2) - (b.left + b.width / 2);
    const dy = (h.top + h.height / 2) - (b.top + b.height / 2);
    // appear (slight settle) and stand — timers (not rAF) so it runs even in a background tab
    burst.style.transform = 'scale(1.12)';
    void burst.offsetWidth;
    setTimeout(() => {
      burst.style.transition = `transform ${APPEAR}ms cubic-bezier(.2,.8,.2,1), opacity ${APPEAR}ms ease`;
      burst.style.transform = 'scale(1)';
      burst.style.opacity = '1';
    }, 30);
    // after the hold, reveal the home and fly the title to the hero slot
    setTimeout(() => {
      setEntered(true);
      setTimeout(() => {
        burst.style.transition = `transform ${FLY}ms cubic-bezier(.3,.72,.2,1), opacity ${FLY * 0.4}ms ease ${FLY * 0.6}ms`;
        burst.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
        burst.style.opacity = '0';
      }, 40);
    }, APPEAR + HOLD);
    setTimeout(() => setGate('gone'), APPEAR + HOLD + FLY + 60);
  }, []);
  // LAUNCH: the rocket on the button tips over onto its side, backs up to the left end, then flies across to the right
  // and out, painting the button gold behind it. The site opens as it leaves.
  const [launching, setLaunching] = useState(false);
  const launchBtnRef = useRef<HTMLButtonElement>(null);
  const rocketRef = useRef<HTMLSpanElement>(null);
  const startLaunch = useCallback(() => {
    if (launchingRef.current || enteringRef.current) return;
    launchingRef.current = true;
    const galaxy = (window as GalaxyWindow).__galaxy, btn = launchBtnRef.current, rk = rocketRef.current;
    if (!btn || !rk || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { galaxy?.launch(); enterSite(); return; }
    setLaunching(true);
    const TURN = 460, FLY = 950, t0 = performance.now();
    const home = rk.offsetLeft, size = rk.offsetWidth, wide = btn.offsetWidth, back = 16 - home, out = wide - home + size;
    const box = btn.getBoundingClientRect();
    // the word's letters, and where each stands on the button: the rocket's flame burns each one away as it passes
    const letters = [...btn.querySelectorAll<HTMLElement>('.gl-word i')].map((el) => { const b = el.getBoundingClientRect(); return { el, at: b.left - box.left + b.width / 2 }; });
    let gone = false;
    const step = (now: number) => {
      const t = now - t0, turn = Math.min(1, t / TURN), fly = Math.min(1, Math.max(0, t - TURN) / FLY);
      const s = turn - 1, tip = 1 + 2.2 * s * s * s + 1.2 * s * s;          // tips past level and settles
      const x = back * (turn * turn * (3 - 2 * turn)) + (out - back) * Math.pow(fly, 2.1);
      rk.style.transform = `translateX(${x.toFixed(1)}px) rotate(${(90 * tip).toFixed(1)}deg) scale(${(1 + .6 * turn).toFixed(3)})`;
      rk.style.setProperty('--burn', (turn * .45 + fly * .9).toFixed(3));
      btn.style.setProperty('--lp', fly ? Math.min(1, Math.max(0, (home + x + size / 2) / wide)).toFixed(4) : '0');
      if (fly > 0) for (const l of letters) if (home + x + size * .6 >= l.at) l.el.classList.add('is-gone');
      if (fly > 0 && !gone) { gone = true; galaxy?.launch(); }              // the galaxy rushes past with it
      if (fly > 0 && fly < 1) galaxy?.puff(box.left + home + x, box.top + box.height / 2, 5, 120);
      if (fly < 1) { requestAnimationFrame(step); return; }
      galaxy?.puff(box.right, box.top + box.height / 2, 90, -160);
      window.setTimeout(enterSite, 120);
    };
    requestAnimationFrame(step);
    window.setTimeout(enterSite, TURN + FLY + 900);   // a background tab pauses frames: never get stuck (enterSite runs once)
  }, [enterSite]);
  // Enter / Space anywhere on the entry screen also enters (the button handles its own keys).
  useEffect(() => {
    if (gate !== 'show' || !introDone) return;   // not while the intro is still playing
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      startLaunch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gate, startLaunch, introDone]);

  const openRegister = (passId?: PassId) => {
    if (passId) setFormData((f) => ({ ...f, pass: passId }));
    setRegisterSuccess(false);
    setIsRegisterOpen(true);
  };
  const registerNow = useCallback(() => openRegister(), []);   // the same function every time, so the timeline is not drawn again

  const submittingRef = useRef(false);
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if ((pass.id === 'oneday' || pass.id === 'twoday') && !formData.events.length) {
      notify('Pick the events you will attend. They must be booked before the fest.');
      return;
    }
    if (BACKEND_ENABLED) {
      // The server re-checks every teammate, the team size, the event limits, the one-team-per-person rule and works out the price.
      if (submittingRef.current) return;
      submittingRef.current = true;
      submitRegistration({
        pass: pass.id,
        day: pass.pickDay ? formData.day : null,
        teamName: pass.team ? formData.teamName.trim() : null,
        members: pass.team ? teamMembers.map((m) => ({ id: m.id.trim().toUpperCase(), name: normalizeName(m.name) })) : [],
        events: pass.id === 'oneday' || pass.id === 'twoday' ? formData.events : []
      }).then(
        () => setRegisterSuccess(true),
        (err) => notify(backendError(err))
      ).finally(() => { submittingRef.current = false; });
      return;
    }
    if (pass.team) {
      const bad = memberChecks.findIndex((c) => c !== 'ok');
      if (bad !== -1) {
        const why: Record<MemberCheck, string> = {
          'ok': '',
          'bad-format': 'enter a valid Cosmos ID (e.g. COS27-4821)',
          'not-found': 'no participant has this Cosmos ID yet — they must get their own ID first',
          'name-mismatch': 'the name does not match this Cosmos ID (write it exactly as registered)',
          'duplicate': 'this Cosmos ID is already in the team',
          'busy': 'this person is already in another team for the hackathon'
        };
        notify(`Member ${bad + 2}: ${memberChecks[bad] ? why[memberChecks[bad]!] : 'enter their Cosmos ID and name'}.`);
        return;
      }
    }
    addRegistration({
      pass: pass.id,
      day: pass.pickDay ? formData.day : null,
      team_name: pass.team ? formData.teamName.trim() : null,
      leader_name: `${profile.name} (${profile.id})`,
      members: pass.team ? teamMembers.map((m) => `${normalizeName(m.name)} (${m.id.trim()})`) : [],
      email: profile.email,
      phone: profile.phone,
      college: profile.college,
      amount: passTotal
    });
    setRegisterSuccess(true);
  };

  /* ---- modal escape / scroll lock ---- */
  const anyModal = isRegisterOpen;
  useEffect(() => {
    if (!anyModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsRegisterOpen(false);
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [anyModal]);

  // Allspark roster order and sides: boards alternate right / left, each leader's picture in the open half.
  const STAGE_ORDER: { key: string; card: 'left' | 'right' }[] = [
    { key: 'supernova', card: 'right' },
    { key: 'nebula', card: 'left' },
    { key: 'bigbang', card: 'right' },
    { key: 'orbit', card: 'left' }
  ];
  // The leaders' robots stand in the 3D scene only on the main page; the roster shows them as images.
  const stageRef = useRef<StageState>({ key: null, u: 0, introId: 0, introKey: '', fromU: 0, standU: 0, enterU: 0, leaveKey: '', leaveU: 0, settled: false, snapHide: false, rows: {} });
  const [deckPass, setDeckPass] = useState<number | null>(null);   // pass raised out of the deck (hover / focus); null = deck at rest

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-amber-400 selection:text-black relative overflow-x-clip">

      {/* Themed targeting-reticle cursor (recolors with the active faction) */}
      <style dangerouslySetInnerHTML={{ __html: cosmosCursorCss(active ? CURSOR_HEX[active.theme] : '#cfe0ff') }} />

      {/* Flat space backdrop (no WebGL): black sky, a few stars and a soft glow */}
      <style dangerouslySetInnerHTML={{ __html: MOTION_CSS }} />
      <CosmosBackdrop />
      {/* Dims the 3D arena while the techno-fest section takes over (home page only; see .scene-dim) */}
      {!active && !subPage && <div className="scene-dim fixed inset-0 z-0 pointer-events-none" aria-hidden="true" />}



      {/* Entry screen — midnight stage with the Autobot insignia, COSMOS'27 and ENTER.
          The ENTER click is also the gesture that unlocks audio. */}
      {!coverGone && (
        <div className={`site-cover ${coverUp ? '' : 'is-off'}`} aria-hidden="true">
          <img src={BASE + 'assets/cosmos-mark.webp'} alt="" className="w-16 h-16 object-contain opacity-90" />
          <span className="site-cover-bar"><i /></span>
        </div>
      )}
      {gate !== 'gone' && (
        <div
          className={`fixed inset-0 z-[70] overflow-hidden ${gate === 'leaving' ? 'gate-leave' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="COSMOS'27 — enter the site"
        >
          {/* backdrop layers (fade out on ENTER to reveal the arena) */}
          <div className="gate-stage absolute inset-0 gate-bg">
            {/* the site's own star sky, and over it the loading screen's canvas, still running: its black hole has burst
                open into a quiet sky of twinkling stars (index.html), under two slow searchlights */}
            <div className="gate-sky"><DeepSky /></div>
            <div className="gate-lights" aria-hidden="true"><i /><i /></div>
            <div ref={gateGalaxyRef} className="gate-galaxy" />
            <div className="gate-shade" />
          </div>

          {/* COSMOS'27 that zooms in and settles into the home hero's place on ENTER */}
          <div className="gate-title-burst absolute inset-0 flex items-center justify-center pointer-events-none px-4" aria-hidden="true">
            <div ref={burstRef} style={{ opacity: 0 }}>
              <img src={BASE + 'assets/cosmos-logo.webp'} alt="" className="block w-[min(86vw,960px)] h-auto" draggable={false} />
            </div>
          </div>

          <div
            className={`gate-content relative h-full flex flex-col items-center justify-center text-center px-5 ${gateReady && introDone ? '' : 'gate-hold'}`}
            style={{ gap: 'clamp(12px, 2.8vh, 28px)' }}
          >
            <h1 className="gate-rise gate-fade gate-logo-wrap m-0" style={{ animationDelay: '.1s' }}>
              <img src={BASE + 'assets/cosmos-logo.webp'} alt="COSMOS'27 · Beyond Infinity" className="block mx-auto h-auto"
                style={{ width: 'min(84vw, 720px)', maxHeight: '26vh', objectFit: 'contain' }} draggable={false} />
              <span className="gate-logo-shine" aria-hidden="true" style={{ ['--logo' as string]: `url(${BASE}assets/cosmos-logo.webp)` }} />
            </h1>

            <div className="gate-rise gate-fade flex flex-col items-center gap-3" style={{ animationDelay: '.28s' }}>
              <div className="h-px w-[min(72vw,440px)] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" />
              <p className="font-bold uppercase tracking-[0.16em] text-slate-200 text-[clamp(0.78rem,1.7vw,1rem)] leading-relaxed">
                <span className="block">KPR Institute of Engineering and Technology</span>
                <span className="block mt-1 text-amber-300 whitespace-nowrap">Feb 11–12, 2027</span>
              </p>
            </div>

            {/* LAUNCH: the screen goes black, the COSMOS'27 logo holds in the middle, then flies to its place in the
                home page's solar system as the site opens (enterSite) */}
            <div className="emblem-in mt-[clamp(14px,3.5vh,34px)] flex flex-col items-center" style={{ animationDelay: '.1s' }}>
              <button ref={launchBtnRef} type="button" onClick={startLaunch} aria-label="Launch into COSMOS'27"
                className={`gate-launch${launching ? ' gl-go' : ''}`} aria-busy={launching || undefined}>
                <span className="gl-fill" aria-hidden="true" />
                <span ref={rocketRef} className="gl-rk" aria-hidden="true"><Rocket className="gl-rocket w-5 h-5 -rotate-45" /></span>
                <span className="gl-word">{[...'Launch'].map((ch, i) => <i key={i}>{ch}</i>)}</span>
              </button>

            </div>
          </div>
        </div>
      )}

      {/* a world's entrance film: opens from the planet, plays, and lands on the world's big planet */}
      {film && (() => { const h = heroByKey(film.key); if (!h) return null; return (
        <WorldIntro key={film.id} worldKey={film.key as 'supernova'} from={film.from} title={h.name} tagline={h.tagline} sound={soundEnabled}
          onCovered={() => {
            setIntro({ key: film.key, id: film.id });
            if (activeHeroRef.current !== film.key) goHeroRef.current(film.key, undefined, true);
          }}
          onClosing={() => setIntro(null)}
          onDone={() => setFilm(null)}
          onSound={(on) => audioFX.dip(on)} />
      ); })()}

      {/* Cinematic vignette + film grain */}
      <div
        className="fixed inset-0 pointer-events-none z-10"
        style={{ background: 'radial-gradient(ellipse at 50% 42%, transparent 52%, rgba(2,4,10,0.72) 100%)' }}
      />
      <div
        className="fixed inset-0 pointer-events-none z-10 opacity-[0.035]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
        }}
      />

      {/* the gold progress line: on the techno-fest page only (not on leader pages, My Pass, Food & Stay, Certificate) */}
      <SiteScrollbar hold={!!active || !!subPage || (homePhase !== 'explored' && homePhase !== 'opening')} pin={homePhase === 'opening'} />

      {/* ===================== HEADER ===================== */}
      {/* phone menu open: a see-through layer behind the header catches a tap outside the menu and closes it */}
      {mobileMenuOpen && <div className="fixed inset-0 z-40 xl:hidden" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />}
      <header className={`site-header fixed top-0 left-0 right-0 z-50 ${mobileMenuOpen || (!activeHero && !subPage ? homePhase === 'explored' && scrolled : scrolled) ? 'hdr-solid' : ''} ${entered ? 'fade-in' : ''}`}>
        <div className="relative px-5 sm:px-10 lg:px-6 2xl:px-10 h-20 flex items-center justify-between gap-3">

          <button onClick={goHome} className="flex items-center text-left" aria-label="COSMOS'27 home">
            {/* The COSMOS'27 logo (transparent), sized to the header bar */}
            <img src={COSMOS_LOGO_SM} alt="COSMOS'27 · Beyond Infinity" width={128} height={44} decoding="async" className="h-10 sm:h-11 w-auto" />
          </button>

          <nav className="nav-type hidden xl:flex absolute left-1/2 -translate-x-1/2 items-center whitespace-nowrap ml-[58px] 2xl:ml-[54px] min-[1700px]:ml-1.5 gap-[22px] 2xl:gap-[24px] min-[1700px]:gap-[30px] text-[11px] 2xl:text-[13px] uppercase tracking-[0.08em] 2xl:tracking-[0.12em]">
            <button onClick={goHome} className={`transition-colors hover:text-[#a9c2ff] ${!activeHero && !subPage && homePhase !== 'explored' ? 'text-[#a9c2ff]' : 'text-white'}`}>HOME</button>
            {HEROES.map((h) => (
              <button
                key={h.key}
                onClick={() => goHero(h.key)}
                className={`transition-colors ${THEME[h.theme].text} nav-w ${activeHero === h.key ? 'nav-on' : ''}`}
              >
                {h.name}
              </button>
            ))}
            <button onClick={goPasses} className={`transition-colors hover:text-[#a9c2ff] ${!activeHero && !subPage && homePhase === 'explored' && navSection === 'passes' ? 'text-[#a9c2ff]' : 'text-white'}`}>PASSES</button>
            <button onClick={goFood} className={`transition-colors hover:text-[#a9c2ff] ${subPage === 'food' ? 'text-[#a9c2ff]' : 'text-white'}`}>FOOD &amp; STAY</button>
            <button onClick={goContact} className={`transition-colors hover:text-[#a9c2ff] ${!activeHero && !subPage && homePhase === 'explored' && navSection === 'contact' ? 'text-[#a9c2ff]' : 'text-white'}`}>CONTACT</button>
            <button onClick={goCertificate} className={`transition-colors hover:text-[#a9c2ff] ${subPage === 'certificate' ? 'text-[#a9c2ff]' : 'text-white'}`}>CERTIFICATE</button>
          </nav>

          <div className="hidden sm:flex items-center gap-4">
            <button
              onClick={goMyPass}
              title={profile ? `My pass · ${profile.id}` : 'Get your Cosmos ID'}
              className={`cz-btn cz-btn-sm cz-idpill hidden md:inline-flex ${subPage === 'mypass' ? 'is-on' : ''}`}
              style={{ ['--c' as string]: active ? CURSOR_HEX[active.theme] : '#8aa9ff' }}
            >
              <span className="id-tile" aria-hidden="true"><QrCode className="w-4 h-4" /></span> <span className="hidden lg:inline">{profile ? <>My pass<span className="hidden min-[1700px]:inline"> · {profile.id}</span></> : 'Get Cosmos ID'}</span>
              {profile && <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-black/20" aria-label="Signed in" />}
            </button>
          </div>

          {/* Phones: the same entry point, next to the menu button. Green dot = signed in. */}
          <button
            onClick={goMyPass}
            aria-label={profile ? `My pass, ${profile.id}` : 'Get your Cosmos ID'}
            className={`sm:hidden relative ml-auto mr-2 cz-idpill id-phone ${subPage === 'mypass' ? 'is-on' : ''}`}
          >
            <QrCode className="w-6 h-6" />
            {profile && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-950" />}
          </button>

          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className={`xl:hidden p-2 border ${t.ring} bg-slate-950/40 text-slate-200`}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="xl:hidden border-b border-slate-800 bg-slate-950/95 p-4 font-mono text-xs max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain">
            <button onClick={goHome} className="block w-full text-left py-3 text-slate-300 font-bold">HOME</button>
            {HEROES.map((h) => (
              <button key={h.key} onClick={() => goHero(h.key)} className={`block w-full text-left py-3 font-bold ${THEME[h.theme].text}`}>
                {h.name} <span className="text-slate-500">· {h.tagline}</span>
              </button>
            ))}
            <button onClick={goPasses} className="block w-full text-left py-3 text-slate-300 font-bold">PASSES <span className="text-slate-500">· Pricing &amp; access</span></button>
            <button onClick={goFood} className="block w-full text-left py-3 text-slate-300 font-bold">FOOD &amp; STAY <span className="text-slate-500">· Accommodation &amp; meals</span></button>
            <button onClick={goContact} className="block w-full text-left py-3 text-slate-300 font-bold">CONTACT <span className="text-slate-500">· Call the coordinators</span></button>
            <button onClick={goCertificate} className="block w-full text-left py-3 text-slate-300 font-bold">CERTIFICATE <span className="text-slate-500">· Download yours</span></button>
            <button onClick={goMyPass} className="block w-full text-left py-3 text-amber-300 font-bold">MY PASS <span className="text-slate-500">· {profile ? profile.id : 'Get your Cosmos ID'}</span></button>
            <button onClick={() => openRegister()} className={`key-white mt-3 w-full px-4 py-2.5 text-xs rounded-lg ${t.btn} font-black`}>REGISTER</button>
          </div>
        )}
      </header>

      {/* ===================== MAIN ===================== */}
      <main className="relative z-10 pt-20">

        {subPage === 'certificate' ? (
          <CertificatePage profile={profile} onMyPass={goMyPass} />
        ) : subPage === 'food' ? (
          <FoodStayPage profile={profile} />
        ) : subPage === 'mypass' ? (
          <MyPassPage profile={profile} onProfile={setProfile} authUser={authUser} authReady={authReady} />
        ) : (<>
          {/* Home stays built (hidden, not painted) while a world is open, so going back to it, or on to another
              world, never rebuilds the whole home page: that rebuild was the hitch on every switch. */}
          {homeSeen.current && (
          <div className={active ? 'page2-off' : undefined}>
          {/* ======================= HOME ======================= */}
          <>
            {/* The hero page. While the techno-fest page is up it stays built but hidden (no size, not painted), so
                going back (scrolling up, HOME) only reveals it instead of rebuilding it in the first frame. */}
            <div className={homePhase === 'explored' ? 'page2-off' : undefined}>
            {/* Hero: COSMOS'27 at the centre of its solar system, the four arenas circling it (tap one to open it),
                then the dates, the buttons and the countdown. Flat SVG, no WebGL. */}
            <section className="hero-band cz-hero relative px-4">
              <HomeSatellites announcements={announcements} />
              <div className={`hero-col h-full w-full max-w-[1240px] mx-auto flex flex-col items-center text-center ${entered ? 'scene-in' : ''}`}>
                <img src={BASE + 'assets/kpr-hd.png'} alt="KPR Institute of Engineering and Technology" decoding="async"
                  className="kpr-bold shrink-0 w-auto object-contain" style={{ height: 'clamp(3.1rem, 9vh, 6rem)' }} />
                <p className="cz-dept shrink-0 m-0">
                  Department of Computer Science and Engineering
                </p>
                {/* the COSMOS'27 logo alone, as big as the space left between the words above and the buttons below allows,
                    so the home page still fits one screen; the ENTER title flies in and lands exactly on it */}
                <div className="cz-hero-stage relative flex-1 min-h-0 flex items-center justify-center" style={{ width: '100vw' }}>
                  <h1 ref={heroTitleRef} className="cz-hero-logo gate-logo-wrap m-0 pointer-events-none">
                    <img src={BASE + 'assets/cosmos-logo.webp'} alt="COSMOS'27 · Beyond Infinity" width={1532} height={527} className="block w-full h-auto" draggable={false} />
                    <span className="gate-logo-shine" aria-hidden="true" style={{ ['--logo' as string]: `url(${BASE}assets/cosmos-logo.webp)` }} />
                  </h1>
                </div>
                <div className="cz-hero-btns shrink-0 flex justify-center mt-[1.8vh]">
                  <Magnetic><button type="button" onClick={() => openRegister()} className="cz-key cz-key-lg key-white"><span className="mag-in">Register now</span></button></Magnetic>
                </div>
                <div className="shrink-0 mt-[1.2vh] mb-[clamp(1.5rem,7vh,4.5rem)]"><Countdown /></div>
                {/* phones: the rest of the fest is one swipe up (or a tap here) */}
                <button type="button" onClick={explore} className="sm:hidden shrink-0 swipe-cue mx-auto mb-2 flex flex-col items-center gap-0.5 text-[#c3c9d6] text-xs" aria-label="Explore the fest">
                  <ChevronRight className="w-5 h-5 -rotate-90" aria-hidden="true" />
                  <span>Swipe up to explore</span>
                </button>
              </div>
            </section>

            </div>

            {/* Second page (EXPLORE). While the hero page is up its headline waits just under the screen, already drawn, so the
                switch only has to move it (see glidePages) and the hero still has nothing to scroll to. */}
            <div className={homePhase === 'explored' ? 'page2' : 'page2 page2-warm'} {...(homePhase === 'hero' ? { inert: '' } : {})}>
            {/* the headline on its own Transformers backdrop */}
            {/* As its own page the section runs up under the header (its backdrop, not the 3D arena, shows there) */}
            <div className="relative -mt-20">
              <TechnoFestSectionMemo rev={contentRev} full />
            </div>

            {/* Hazard-tape ticker: the key facts at a glance */}
            <FactTapeMemo latest={announcements[0]?.message} rev={contentRev} />

            {/* The rest of the second page stays skipped while EXPLORE (or its reverse) glides: only the headline is
                on screen then, and revealing everything below it in the first frame was a ~100 ms freeze that made
                the switch stutter. It comes in once the glide has landed and the screen is still. */}
            <div className={homePhase !== 'explored' && page2Primed ? 'page2-off' : undefined}>

            {/* Announcements posted from /admin, in their own section (hidden when there are none) */}
            {announcements.length > 0 && (
              /* Opaque dark steel like the sections around it (the 3D scene idles under this page), with the
                 same label style as "Choose your leader"; each update is a small armour plate. */
              <section id="announcements" aria-labelledby="announcements-title" className="ann-sec relative scroll-mt-24">
                <div className="ann-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
                <div className="relative sec-wrap sec-narrow">
                  <div className="text-center sec-hd space-y-3">
                    <SectionLabel>Latest updates</SectionLabel>
                    <h2 id="announcements-title" className="sec-title">Announcements</h2>
                  </div>
                  <ul className="space-y-3">
                    {announcements.map((a, i) => (
                      <li key={a.id}>
                        <HudBox inner="ann-in flex items-start gap-4 sm:gap-5 px-5 py-4 sm:px-6">
                          {(() => {
                            // the date as a small calendar tile: day, month, year
                            const d = new Date(a.created_at);
                            return (
                              <time dateTime={a.created_at} className="ann-date">
                                <span className="ann-day">{String(d.getDate()).padStart(2, '0')}</span>
                                <span className="ann-mon">{d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase()}</span>
                                <span className="ann-yr">{d.getFullYear()}</span>
                              </time>
                            );
                          })()}
                          <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                            <div className="hud-lbl">
                              <span className="hud-dia" aria-hidden="true" />
                              {i === 0 ? 'Latest update' : 'Update'}
                            </div>
                            <p className="text-sm sm:text-base font-semibold text-white leading-relaxed break-words">{a.message}</p>
                          </div>
                        </HudBox>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* Overall prize-pool cinematic reveal */}
            <PrizePoolSectionMemo rev={contentRev} />

            {/* From the leaders down to the FAQ, one continuous Cybertron-at-night scene sits behind every section
                (CybertronWorld): the leaders stand in front of the city, and every section after them is a see-through
                panel on the same scene, so the site keeps one theme to the end. */}
            <div className="cyb-world">
            <CybertronWorld />
            <div className="cyb-world-in" aria-hidden="true" />

            {/* Events / roster: one row per leader. Boards alternate right / left; on laptops and desktops each
                leader's picture stands in the open half beside its board (plain images: they scroll with the page). */}
            <section id="roster" ref={rosterRef} className="roster-sec relative scroll-mt-24">
              {/* the dots that turn into each world as it scrolls into the middle of the screen (laptops and up) */}
              <OrbMorph sectionRef={rosterRef} />
              {/* Backdrop: the shared Cybertron night scene (CybertronWorld) — the leaders stand in front of the city.
                  Only a soft glow of the section's own sits on it, faded out at the edges so nothing draws a line. */}
              <div className="roster-glow absolute inset-0 pointer-events-none" aria-hidden="true" />
              {/* energon conduit from the prize section down to the label */}
              <div className="pv-conduit absolute left-1/2 z-20 -top-5 h-[6.25rem] sm:-top-7 sm:h-[6.75rem]" aria-hidden="true"><i /><i /></div>
              <div className="relative sec-wrap sec-worlds">
                <div className="text-center max-w-3xl mx-auto sec-hd space-y-3">
                  <SectionLabel n="01">4 worlds</SectionLabel>
                  <h2 className="sec-title">Four corners of the cosmos</h2>
                  <p className="text-slate-300 text-sm sm:text-base">
                    Every event of COSMOS'27 lives in one of four worlds. Scroll to explore them, or step into a world to see its events.
                  </p>
                  {/* where the swarm rests as a dotted line before the first world forms */}
                  <div data-orb-line className="hidden lg:block h-10 mt-4" aria-hidden="true" />
                </div>

                {(() => {
                  // one world's board (the same on the stage and in the phone list)
                  const worldCard = (key: string, _card: string, idx: number, cls: string, swap = false) => {
                    const h = heroByKey(key)!;
                    const hex = CURSOR_HEX[h.theme];
                    // a world's board: no box. A rule of the world's colour down its left, a big faint number, the
                    // name, its story, two figures and a way in.
                    return (
                      <button onClick={() => goHero(h.key)} data-film-key={h.key} className={`rs-board group w-full text-left relative ${cls}`} style={{ ['--c' as string]: hex } as React.CSSProperties}>
                        <span className="rs-board-n" aria-hidden="true">{String(idx + 1).padStart(2, '0')}</span>
                        <div key={h.key} className={`relative ${swap ? 'rs-swap' : ''}`}>
                          <p className="rs-board-k">World {String(idx + 1).padStart(2, '0')} <span aria-hidden="true">/</span> {h.tagline}</p>
                          <h3 className="cz-world-title mt-3" style={{ ['--c' as string]: hex }}>{h.name}</h3>
                          <p className="mt-4 text-slate-300 text-sm sm:text-base lg:text-[17px] leading-relaxed max-w-xl">{h.lore}</p>
                          <dl className="rs-board-stats">
                            <div><dt>{h.prizePool ? 'Prize pool' : 'You leave with'}</dt><dd>{h.prizePool ? inr(h.prizePool) : 'Certificates'}</dd></div>
                            <div><dt>Events</dt><dd>{String(h.events.length).padStart(2, '0')}</dd></div>
                          </dl>
                          <span className="rs-board-go">Enter world<ChevronRight className="w-4 h-4" aria-hidden="true" /></span>
                        </div>
                      </button>
                    );
                  };
                  const cur = STAGE_ORDER[Math.min(rosterIdx, STAGE_ORDER.length - 1)];
                  const curHex = CURSOR_HEX[heroByKey(cur.key)!.theme];
                  return (<>
                    {/* Laptops and up: a scroll stage, pinned while the visitor scrolls through it. On the left the
                        dots take the shape of the world being read; on the right one board stays put and only its
                        contents change. Each world has an equal share of the scroll; the names under the dots jump to one. */}
                    <div ref={rosterStageRef} className="rs-stage hidden lg:block relative" style={{ height: `calc(100svh - 5rem + ${(STAGE_ORDER.length - 1) * 80}svh)` }}>
                      <div className="sticky top-20 h-[calc(100svh-5rem)] grid grid-cols-[minmax(0,1fr)_minmax(0,min(52%,760px))] gap-8 items-center py-6" style={{ ['--c' as string]: curHex } as React.CSSProperties}>
                        <div data-stage-row={cur.key} className="relative h-full min-h-0">
                          {/* the swarm (OrbMorph) forms this world here */}
                          <div className="roster-bot absolute inset-x-0 top-10 bottom-20" aria-hidden="true" />
                          {/* which world this is: the four planets strung on one orbit, the current one grown and ringed */}
                          <div className="wk4" role="img" aria-label={`World ${rosterIdx + 1} of ${STAGE_ORDER.length}`}>
                            {STAGE_ORDER.map(({ key }, i) => (
                              <i key={key} className={i === rosterIdx ? 'is-on' : ''} style={{ ['--c' as string]: CURSOR_HEX[heroByKey(key)!.theme] } as React.CSSProperties} />
                            ))}
                          </div>
                          <ol className="rs-rail" aria-label="Worlds">
                            {STAGE_ORDER.map(({ key }, i) => {
                              const h = heroByKey(key)!;
                              return (
                                <li key={key}>
                                  <button type="button" onClick={() => pickWorld(i)} aria-current={i === rosterIdx ? 'true' : undefined}
                                    className={i === rosterIdx ? 'is-on' : ''} style={{ ['--c' as string]: CURSOR_HEX[h.theme] } as React.CSSProperties}>
                                    {h.name}
                                  </button>
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                        {worldCard(cur.key, 'right', rosterIdx, '', true)}
                      </div>
                    </div>
                    {/* Phones and tablets: the boards one under another */}
                    <div className="lg:hidden space-y-8">
                      {STAGE_ORDER.map(({ key, card }, idx) => <div key={key} data-jump-in>{worldCard(key, card, idx, '')}</div>)}
                    </div>
                  </>);
                })()}
              </div>
            </section>

            {/* Fest passes — same arena backdrop as the events section (the 3D floor shows through,
                dark-steel fade at the bottom, vignette edges) with the passes as a deck of
                Cybertronian access keys: overlapping cut-corner cards, the one you point at slides
                up out of the deck. Phones and tablets get a plain grid. */}
            <section id="passes" className="pass-page relative overflow-hidden">
              {/* The pass rack: the passes' own backdrop (the 3D arena belongs to the home page only) is dark steel
                  with a blueprint grid; the four passes hang from a steel bar on lanyards */}
              <div className="pv2-bg absolute inset-0 pointer-events-none" aria-hidden="true">
                <div className="pv2-grid absolute inset-0" />
              </div>
              <div className="relative sec-wrap" data-jump-in>
                <div className="text-center max-w-3xl mx-auto sec-hd space-y-3">
                  <SectionLabel n="02">Fest passes</SectionLabel>
                  <h2 className="sec-title">Choose your pass</h2>
                  <p className="text-slate-300 text-sm sm:text-base">
                    One pass, many worlds. Pick the access that fits your mission for Feb 11 – 12, 2027.
                  </p>
                </div>

                <div className={`pass-deck ${deckPass === null ? 'is-rest' : ''}`} onMouseLeave={() => setDeckPass(null)}>
                  {/* the steel bar the badges hang from (laptops): their lanyards loop over it */}
                  <div className="pass-bar" aria-hidden="true"><i /><i /></div>
                  {(['hackathon', 'exclusive', 'twoday', 'oneday'] as PassId[]).map((id, i, all) => {   // ₹499 · ₹499 · ₹399 · ₹299
                    const p = passById(id);
                    const hex = CURSOR_HEX[p.theme];
                    const on = deckPass === i;
                    return (
                      <div
                        key={p.id}
                        className={`pass-slot ${on ? 'pass-on' : ''}`}
                        style={{ ['--c' as string]: hex, zIndex: on ? 20 : deckPass === null ? all.length - i : all.length - Math.abs(i - deckPass) }}
                        onMouseEnter={() => setDeckPass(i)}
                        onFocus={() => setDeckPass(i)}
                      >
                      {/* an ID badge on a lanyard: two woven straps in the pass colour come down from above and meet in a
                          steel swivel clip, which hooks through the slot punched in the top of the card */}
                      <span className="pass-lan" aria-hidden="true">
                        <svg viewBox="0 0 80 120" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id={`lanFade${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".35" stopColor="#fff" /></linearGradient>
                            <mask id={`lanMask${i}`}><rect width="80" height="120" fill={`url(#lanFade${i})`} /></mask>
                            <pattern id={`lanWeave${i}`} width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="3" fill={hex} /><rect y="2.2" width="4" height=".8" fill="#000" fillOpacity=".22" /></pattern>
                          </defs>
                          <g mask={`url(#lanMask${i})`}>
                            <path d="M4 0 H18 L41 92 H35 Z" fill={`url(#lanWeave${i})`} />
                            <path d="M62 0 H76 L45 92 H39 Z" fill={`url(#lanWeave${i})`} />
                            <path d="M62 0 H76 L45 92 H39 Z" fill="#000" fillOpacity=".25" />
                          </g>
                        </svg>
                        {/* the clip: a crimp where the straps meet, a swivel ring and the hook */}
                        <i className="pass-clip"><b /><u /></i>
                      </span>
                      {/* a printed ID card: the pass's name and its price are the two big things on it */}
                      <div className="pass-card" data-focal onClick={() => openRegister(p.id)}>
                        <span className="pass-hole" aria-hidden="true" />
                        <div className="pid">
                          <div className="pid-top">
                            <img src={COSMOS_LOGO_SM} alt="" className="pid-logo" draggable={false} />
                            <p className="pid-when">{p.pickDay ? 'FEB 11 or 12' : 'FEB 11 – 12'}<small>KPRIET · 2027</small></p>
                          </div>
                          <div className="pid-row" aria-hidden="true">
                            <span className="pid-face">
                              <svg viewBox="0 0 202 202">
                                <circle cx="101" cy="100" r="92" fill="#fff" opacity=".22" />
                                <path d="M14 236c2-54 30-78 87-78s85 24 87 78z" fill="#f4f1ff" /><path d="M62 166h78v24q-39 18-78 0z" fill="#cfc8e6" />
                                <rect x="24" y="80" width="18" height="44" rx="8" fill="#b9b0d6" /><rect x="160" y="80" width="18" height="44" rx="8" fill="#b9b0d6" />
                                <circle cx="101" cy="100" r="68" fill="#fff" /><path d="M101 32a68 68 0 0 1 0 136 74 74 0 0 0 0-136z" fill="#ddd7ee" />
                                <rect x="47" y="64" width="108" height="76" rx="37" fill="#17122e" /><path d="M58 100c0-18 12-28 30-28h22c-26 6-36 20-38 46-9-2-14-8-14-18z" fill={hex} />
                                <circle cx="132" cy="88" r="5" fill="#fff" /><circle cx="121" cy="80" r="2.5" fill="#fff" />
                              </svg>
                            </span>
                            <span className="pid-code">{String(i + 1).padStart(2, '0')}<i /></span>
                          </div>
                          <h3 className="pid-name">{p.name.split(' ').map((w) => <span key={w}>{w}</span>)}</h3>
                          <p className="pid-text">{p.blurb}</p>
                          <ul className="pid-perks">
                            {p.perks.filter((perk) => !perk.startsWith('₹')).map((perk) => (   /* the price has its own place below */
                              <li key={perk}>
                                <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill={hex} /><path d="M5.5 10.3l3 3 6-6.4" stroke="#17102a" strokeWidth="2.4" fill="none" /></svg>
                                {perk}
                              </li>
                            ))}
                          </ul>
                          <div className="pid-pay">
                            <p className="pid-price"><b>{inr(p.price)}</b><span>{p.team ? 'per member' : 'per person'}<small>excludes GST</small></span></p>
                            <button type="button" onClick={(e) => { e.stopPropagation(); openRegister(p.id); }} className="pid-go" aria-label={`Book the ${p.name.toLowerCase()}`}>Book pass</button>
                          </div>
                        </div>
                      </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>


            <TimelineSectionMemo rev={contentRev} onRegister={registerNow} />

            <GuestsSectionMemo guests={GUESTS} rev={contentRev} />

            <SponsorsSectionMemo sponsors={SPONSORS} rev={contentRev} />

            {/* Photos uploaded in the admin panel; the section is not there at all until there is at least one */}
            <GallerySectionMemo rev={contentRev} />

            <ContactSectionMemo rev={contentRev} />

            <FaqSectionMemo rev={contentRev} />
            </div>
            </div>
            </div>

          </>
          </div>
          )}
          {active && (
          /* ======================= HERO PAGE ======================= */
          (() => { const leaderEvents = [...active.events].sort((x, y) => (EVENT_SCHEDULE[x.id]?.day ?? 0) - (EVENT_SCHEDULE[y.id]?.day ?? 0)); return (
          /* Two parts: the stage (the leader's identity on the left, a few readouts on the far right, the middle
             left clear for the robot) and, scrolling down, the full briefing of its events (tabs when it has more
             than one). */
          <section key={active.key} className={`leader-page${introPlaying ? ' wi-hold' : ''}`}>
            {/* the film's last frame stays on as a faint sky over the top of the page, so the film and the page are one place */}
            <div className="wp-ambient" aria-hidden="true" style={{ backgroundImage: `url(${worldStill(active.key, 'last')})` }} />
            <div className="relative min-h-[calc(100svh-5rem)] px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pt-8 pb-4 lg:pb-24 flex flex-col">
              <div className="flex-1 grid lg:grid-cols-[minmax(0,26rem)_1fr_19rem] gap-8 items-center">
                {/* Left: who this leader is */}
                <div className="space-y-5 hero-in" style={{ animationDelay: introDelay(0) }}>
                  <h1
                    className={`leading-[.9] font-black uppercase bg-clip-text text-transparent bg-gradient-to-r ${t.titleGrad}`}
                    style={{ fontSize: 'clamp(2.4rem, 4.2vw, 4.1rem)', letterSpacing: '-.01em', overflowWrap: 'anywhere' }}
                  >
                    {active.name}
                  </h1>
                  <p className={`text-lg sm:text-2xl font-extrabold tracking-wide uppercase ${t.text}`}>{active.tagline}</p>
                  {filmWanted() && (
                    <button type="button" className="wi-replay" data-film-key={active.key} style={{ ['--c' as string]: ARENA_COLORS[active.key as 'supernova'].color } as React.CSSProperties}
                      onClick={(e) => startFilm(active.key, e.currentTarget.getBoundingClientRect())}>
                      <span className="wi-still" aria-hidden="true" style={{ backgroundImage: `url(${worldStill(active.key, 'first')})` }}><i /></span>
                      <span className="wi-replay-t">Watch the film<b>How {ARENA_COLORS[active.key as 'supernova'].name} began</b></span>
                    </button>
                  )}
                  {/* phones and tablets: an open window where the robot stands, between the name and the rest */}
                  <div className="lg:hidden h-[46svh] flex items-center justify-center" aria-hidden="true">
                    <div className="h-full max-h-[22rem] aspect-square"><WorldPlanet arena={active.key as 'supernova'} /></div>
                  </div>
                  <div className="leader-mob-panel space-y-5">
                  <p className="text-slate-300 leading-relaxed text-sm sm:text-base max-w-md">{active.lore}</p>
                  <div className="pt-1">
                    <button onClick={() => openRegister(active.kind === 'main' ? 'hackathon' : 'oneday')} className={`${t.btn} cz-key-lg key-still`}>
                      Register for {ARENA_COLORS[active.key as 'supernova'].name}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {HEROES.filter((h) => h.key !== active.key).map((h) => (
                      <button key={h.key} onClick={() => goHero(h.key)} data-film-key={h.key} className={`wk ${THEME[h.theme].btn}`}>
                        <span className={`wk-port wk-${h.key}`} aria-hidden="true"><i /></span>
                        {ARENA_COLORS[h.key as 'supernova'].name}
                      </button>
                    ))}
                  </div>
                  </div>
                </div>

                {/* Middle: the world's planet, big and turning; coming from the home page it flies in from its orbit.
                    (No entrance animation of its own, so the flying planet lands on its final place.) */}
                <div className="hidden lg:flex items-center justify-center" aria-hidden="true">
                  <div className="w-full max-w-[30rem] aspect-square"><WorldPlanet arena={active.key as 'supernova'} /></div>
                </div>

                {/* Right edge: arena intel (reactor dial + events by day); an event opens its briefing below */}
                <div className="hero-in leader-mob-panel leader-mob-cont" style={{ animationDelay: introDelay(0.1) }}>
                  <ArenaIntel
                    hero={active}
                    events={leaderEvents}
                    onPick={(i) => { setEvTab(i); document.getElementById('briefing')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  />
                </div>
              </div>

              {/* Down to the briefing */}
              <button
                onClick={() => document.getElementById('briefing')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="brief-hint hero-in absolute inset-x-0 mx-auto w-max bottom-6 hidden lg:flex flex-col items-center gap-1"
                style={{ animationDelay: introDelay(0.2) }}
              >
                {/* right padding = the diamond and its gap (less the trailing letter-spacing), so the words sit on centre */}
                <span className="hud-lbl" style={{ paddingRight: 'calc(6px + .5rem - .16em)' }}><span className="hud-dia" aria-hidden="true" />Event details</span>
                <ChevronRight className="w-5 h-5 rotate-90 text-amber-300" aria-hidden="true" />
              </button>
            </div>

            {/* The briefing: every detail of the event, right on the page. With several events, the choices run
                down the left of the briefing (day order), so switching never needs a scroll back up. */}
            <div id="briefing" className={`brief-sec relative scroll-mt-20 ${introPlaying ? 'intro-wait' : 'intro-show'}`}>
              <div className="brief-wrap relative px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pt-8 lg:pt-5 pb-28 lg:pb-4">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-3" style={{ ['--c' as string]: CURSOR_HEX[active.theme] } as React.CSSProperties}>
                  <span className="pass-hatch shrink-0 hidden sm:block" style={{ ['--c' as string]: CURSOR_HEX[active.theme] }} aria-hidden="true" />
                  <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-white sm:whitespace-nowrap" style={{ fontStretch: '110%' }}>
                    Events under <span className={t.text}>{active.name}</span>
                  </h2>
                  <span className="ev-count shrink-0"><b>{String(leaderEvents.length).padStart(2, '0')}</b> {leaderEvents.length === 1 ? 'EVENT' : 'EVENTS'}</span>
                  <span className="hidden sm:block flex-1 h-px bg-gradient-to-r from-slate-500/60 to-transparent" />
                </div>
                <div className={leaderEvents.length > 1 ? 'grid lg:grid-cols-[15rem_minmax(0,1fr)] gap-3 lg:gap-4 items-stretch' : ''}>
                  {leaderEvents.length > 1 && (
                    <div className="brief-tabs grid grid-cols-2 lg:flex lg:flex-col gap-3" role="tablist" aria-label={`Events under ${active.name}`}>
                      {leaderEvents.map((ev, i) => {
                        const on = i === Math.min(evTab, leaderEvents.length - 1);
                        return (
                          <button
                            key={ev.id}
                            role="tab"
                            aria-selected={on}
                            onClick={() => setEvTab(i)}
                            className={`brief-tab hud-box text-left lg:flex-1 ${on ? 'is-on' : ''}`}
                            style={{ ['--c' as string]: CURSOR_HEX[active.theme] } as React.CSSProperties}
                          >
                            <span className="hud-box-in flex flex-col justify-center px-4 py-3 lg:px-5">
                              <span className="hud-rank">{String(i + 1).padStart(2, '0')} · {DAY_LABEL(ev.id)?.value ?? KIND_LABEL[EVENT_SCHEDULE[ev.id]?.kind ?? 'nontech']}</span>
                              <span className="brief-tab-title block mt-1">{ev.title}</span>
                              <span className="hidden lg:block mt-2 text-xs font-semibold text-amber-300/90 leading-snug">{ev.tag}</span>
                              <span className="hidden lg:block mt-2 hud-sub text-slate-400">{ev.prize.startsWith('₹') ? `${ev.prize} prize` : 'Certificate'}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {(() => {
                    const ev = leaderEvents[Math.min(evTab, leaderEvents.length - 1)];
                    return (
                      <HudBox big className="brief-card" key={ev.id} inner="px-5 py-5 sm:px-7 sm:py-5">
                        <EventBriefing
                          ev={ev}
                          leader={active}
                          btn={t.btn}
                          onRegister={() => openRegister(ev.id === 'hackathon' ? 'hackathon' : 'oneday')}
                        />
                      </HudBox>
                    );
                  })()}
                </div>
              </div>
            </div>
          </section>
          ); })()
          )}
        </>)}

      </main>

      {/* ===================== REGISTER MODAL ===================== */}
      {/* Before an Cosmos ID exists, the "get your ID first" screen wears the colours of the leader
          page it was opened from (Nebula red, BigBang violet …); the pass form keeps its pass colour. */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85" onClick={() => { setIsRegisterOpen(false); setRegisterSuccess(false); }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Registration"
            onClick={(e) => e.stopPropagation()}
            className={`reg-hud hud-box hud-box-xl w-full ${profile && !registerSuccess && !regClosed ? 'reg-book max-w-lg lg:max-w-5xl' : 'max-w-lg'}`}
            style={{ ['--pc' as string]: CURSOR_HEX[pass.theme] } as React.CSSProperties}
          >
          <div className={`hud-box-in reg-scroll relative max-h-[92vh] overflow-y-auto ${profile && !registerSuccess && !regClosed ? '' : 'p-6 sm:p-8 lg:px-9 lg:py-6 space-y-6 lg:space-y-4'}`}>
            <button onClick={() => { setIsRegisterOpen(false); setRegisterSuccess(false); }} aria-label="Close" className="reg-close absolute top-5 right-5 p-2 text-slate-300 hover:text-white">
              <X className="w-5 h-5" />
            </button>

            {regClosed && !registerSuccess ? (
              <div className="text-center space-y-5 py-4">
                <HudLabel>Fest pass registration</HudLabel>
                <h3 className="hud-title text-4xl sm:text-5xl">Registrations are closed</h3>
                <p className="text-sm text-slate-300">Thank you for the response. Registration for COSMOS'27 has closed. If you already registered, your pass and QR are on My Pass.</p>
                <button onClick={() => { setIsRegisterOpen(false); goMyPass(); }} className="tfb tfb-gold w-full py-4 text-xs tracking-[0.2em]">OPEN MY PASS</button>
              </div>
            ) : !profile && !registerSuccess ? (
              <div className="text-center space-y-5 py-4">
                <div className="reg-badge" aria-hidden="true"><span><img src={BASE + 'assets/cosmos-mark.webp'} alt="" /></span></div>
                <div className="space-y-2">
                  <h3 className="hud-title text-3xl sm:text-4xl">Get your Cosmos ID first</h3>
                  <p className="text-sm text-slate-400">
                    Registration, team entry and certificates all use your Cosmos ID. Get yours in a minute, then come back to register.
                  </p>
                </div>
                <button onClick={goMyPass} className="idkey w-full">
                  <QrCode className="w-5 h-5" aria-hidden="true" /> <span>Get Cosmos ID</span>
                </button>
              </div>
            ) : !registerSuccess ? (
              <form onSubmit={handleRegisterSubmit} className="reg-form">
                {/* the band across the top, in the chosen pass's colour, as on the printed passes */}
                <div className="reg-band">
                  <p>Fest pass registration</p>
                  <h3>Get your fest pass</h3>
                  <span>Feb 11 – 12, 2027 · KPR Institute of Engineering and Technology</span>
                </div>

                <div className="reg-cols">
                  <div className="reg-left">
                  <div>
                    <label className="reg-lbl">Choose your pass</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PASSES.map((p) => {
                        const on = p.id === formData.pass;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setFormData((f) => ({ ...f, pass: p.id, events: [] }))}
                            className="reg-tile"
                            style={{ ['--pc' as string]: CURSOR_HEX[p.theme] } as React.CSSProperties}
                          >
                            <span className="reg-tile-n">{p.name.replace(' PASS', '')}</span>
                            <span className="reg-tile-p">{inr(p.price)}</span>
                            <span className="reg-tile-u">per {p.team ? 'member' : 'person'}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="reg-incl">
                      <p>{pass.blurb}</p>
                      <ul>{pass.perks.map((k) => <li key={k}><Check aria-hidden="true" />{k}</li>)}</ul>
                    </div>
                  </div>

                  {pass.pickDay && (
                    <div>
                      <label className="reg-lbl">Choose your day</label>
                      <div className="grid grid-cols-2 gap-2">
                        {FEST_DAYS.map((d, i) => (
                          <button
                            key={d}
                            type="button"
                            aria-pressed={formData.day === i}
                            onClick={() => setFormData((f) => ({ ...f, day: i, events: f.events.filter((id) => EVENT_SCHEDULE[id]?.day === i) }))}
                            className={`px-4 py-3 rounded-xl border text-xs font-mono font-bold tracking-widest transition-colors ${formData.day === i ? `${pt.ring} ${pt.text} bg-slate-950` : 'border-slate-800 bg-slate-950/80 text-slate-400 hover:border-slate-600'}`}
                          >
                            DAY {i + 1} · {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(pass.id === 'oneday' || pass.id === 'twoday') && (
                    <EventPicker
                      pass={pass.id}
                      day={formData.day}
                      selected={formData.events}
                      onChange={(events) => setFormData((f) => ({ ...f, events }))}
                      ring={pt.ring}
                      text={pt.text}
                    />
                  )}

                  {pass.team && (
                    <div className="grid lg:grid-cols-2 gap-3">
                    <div>
                      <label className="reg-lbl">Team name</label>
                      <input
                        type="text" required placeholder="e.g., Cyber Knights"
                        value={formData.teamName}
                        onChange={(e) => { const v = e.target.value; setFormData((f) => ({ ...f, teamName: v })); }}
                        className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-slate-500"
                      />
                    </div>
                    <div>
                      <label className="reg-lbl">Team size</label>
                      <div className="grid grid-cols-2 gap-2">
                        {Array.from({ length: pass.team.max - pass.team.min + 1 }, (_, i) => pass.team!.min + i).map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-pressed={formData.teamSize === n}
                            onClick={() => setFormData((f) => ({ ...f, teamSize: n }))}
                            className={`px-3 py-3 rounded-xl border text-xs font-mono font-bold tracking-widest transition-colors ${formData.teamSize === n ? `${pt.ring} ${pt.text} bg-slate-950` : 'border-slate-800 bg-slate-950/80 text-slate-400 hover:border-slate-600'}`}
                          >
                            {n} MEMBERS
                          </button>
                        ))}
                      </div>
                    </div>
                    </div>
                  )}

                  {pass.team && teamMembers.map((m, i) => {
                    const check = memberChecks[i];
                    const status: Record<MemberCheck, [string, string]> = {
                      'ok': ['text-emerald-400', 'VERIFIED'],
                      'bad-format': ['text-slate-500', 'ID FORMAT: COS27-0000'],
                      'not-found': ['text-rose-400', 'NO SUCH COSMOS ID'],
                      'name-mismatch': ['text-rose-400', 'NAME DOES NOT MATCH THIS ID'],
                      'duplicate': ['text-rose-400', 'ALREADY IN TEAM'],
                      'busy': ['text-rose-400', 'ALREADY IN ANOTHER TEAM FOR THIS EVENT']
                    };
                    // functional update: two fields changing in one tick (autofill, fast typing) must not overwrite each other
                    const setMember = (patch: Partial<{ id: string; name: string }>) => setFormData((f) => {
                      const members = [...f.members];
                      members[i] = { ...members[i], ...patch };
                      return { ...f, members };
                    });
                    return (
                      <div key={i} className="space-y-1.5 lg:space-y-1">
                        <div className="lg:grid lg:grid-cols-[6.3rem_minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-2 lg:items-center">
                        <div className="flex items-center justify-between gap-3 mb-1.5 lg:mb-0">
                          <label className="reg-lbl !mb-0 whitespace-nowrap lg:!tracking-[0.1em]">MEMBER {i + 2}</label>
                          {check && <span className={`lg:hidden text-[10px] font-mono font-bold tracking-widest ${status[check][0]}`}>{status[check][1]}</span>}
                        </div>
                        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 lg:contents">
                          <input
                            type="text" required placeholder="COS27-0000" spellCheck={false} autoCapitalize="characters"
                            aria-label={`Member ${i + 2} Cosmos ID`}
                            value={m.id}
                            onChange={(e) => setMember({ id: e.target.value.toUpperCase() })}
                            className="w-full px-3 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-sm font-mono focus:outline-none focus:border-slate-500"
                          />
                          <input
                            type="text" required placeholder="FULL NAME" autoCapitalize="characters"
                            aria-label={`Member ${i + 2} name`}
                            value={m.name}
                            onChange={(e) => setMember({ name: capsName(e) })}
                            className="w-full px-3 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-slate-500"
                          />
                        </div>
                        </div>
                        {check && <p className={`hidden lg:block text-right text-[10px] font-mono font-bold tracking-widest ${status[check][0]}`}>{status[check][1]}</p>}
                      </div>
                    );
                  })}
                  {pass.team && (
                    <p className="reg-note">Every teammate needs their own Cosmos ID. Ask them to get one from MY PASS first.</p>
                  )}
                  </div>

                  {/* what is being booked, printed on a ticket: the holder above the tear line, the price below it */}
                  <div className="reg-right">
                    <div className="reg-tk">
                      <div className="reg-tk-top">
                        <small>{pass.team ? 'Team leader' : 'Pass holder'}</small>
                        <b>{profile?.name}</b>
                        <span>{profile?.college}</span>
                        <em>{profile?.id}</em>
                      </div>
                      <div className="reg-tk-low">
                        <dl>
                          <div><dt>Pass</dt><dd>{pass.name}</dd></div>
                          <div><dt>Valid</dt><dd>{passValid}</dd></div>
                          <div><dt>Price</dt><dd>{inr(pass.price)} × {passQty} {pass.team ? 'members' : 'person'}</dd></div>
                        </dl>
                        <p className="reg-tk-sum"><span>Total<small>Excludes GST</small></span><b>{inr(passTotal)}</b></p>
                      </div>
                    </div>
                    <div className="reg-acts">
                      <button type="submit" className="tfb tfb-gold reg-go">Generate pass · {inr(passTotal)}</button>
                      <button type="button" className="reg-cancel" onClick={() => { setIsRegisterOpen(false); setRegisterSuccess(false); }}>Cancel</button>
                    </div>
                  </div>
                </div>
              </form>
            ) : (
              <div className="text-center space-y-6 py-2">
                <div className={`p-6 rounded-3xl tf-plate bg-slate-950 border ${pt.ring} ${pt.glow} text-left space-y-4`}>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Zap className={`w-5 h-5 ${pt.text}`} />
                      <span className="font-black tracking-widest text-sm uppercase">COSMOS'27</span>
                    </div>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${pt.chip}`}>{pass.name}</span>
                  </div>
                  <div className="space-y-2 font-mono text-xs">
                    {pass.team && (
                      <div className="flex justify-between gap-3"><span className="text-slate-500">TEAM:</span><span className="text-white font-bold text-right">{formData.teamName}</span></div>
                    )}
                    <div className="flex justify-between gap-3"><span className="text-slate-500">{pass.team ? 'LEADER:' : 'NAME:'}</span><span className="text-slate-300 text-right">{profile?.name} · {profile?.id}</span></div>
                    {pass.team && (
                      <div className="flex justify-between gap-3"><span className="text-slate-500">MEMBERS:</span><span className="text-slate-300 text-right">{teamMembers.map((m) => `${normalizeName(m.name)} · ${m.id}`).join(', ')}</span></div>
                    )}
                    <div className="flex justify-between gap-3"><span className="text-slate-500">COLLEGE:</span><span className="text-slate-300 text-right">{profile?.college}</span></div>
                    {(pass.id === 'oneday' || pass.id === 'twoday') && (
                      <div className="flex justify-between gap-3"><span className="text-slate-500">EVENTS:</span><span className="text-slate-300 text-right">{formData.events.map(eventTitle).join(', ')}</span></div>
                    )}
                    <div className="flex justify-between gap-3"><span className="text-slate-500">VALID:</span><span className={`${pt.text} text-right`}>{passValid}</span></div>
                    <div className="flex justify-between gap-3"><span className="text-slate-500">AMOUNT:</span><span className="text-white font-bold text-right">{inr(passTotal)}</span></div>
                  </div>
                  <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                    <div className="flex items-center gap-2 text-slate-400 text-[10px] font-mono">
                      <QrCode className={`w-10 h-10 ${pt.text}`} />
                      <span>PRESENT AT THE FEST GATE</span>
                    </div>
                    <Trophy className={`w-8 h-8 ${pt.text}`} />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 font-mono">
                  {BACKEND_ENABLED
                    ? 'Registered. Open MY PASS on the day: its QR is scanned at the gate and at each of your events. Payment is collected separately.'
                    : 'Demo confirmation only — connect the backend to store real registrations.'}
                </p>
                <button
                  onClick={() => { setIsRegisterOpen(false); setRegisterSuccess(false); }}
                  className="tfb tfb-gold w-full py-3.5 text-xs tracking-[0.2em]"
                >
                  DONE
                </button>
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* ===================== FOOTER ===================== */}
      {/* Home page only, below the hero (not on a leader page, My Pass or the certificate page) */}
      {!active && !subPage && homePhase !== 'hero' && (
      <footer className="cyb-footer cz-footer relative z-10 pt-10 pb-28 lg:pb-6 text-slate-400 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          {/* Link columns */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
            {([
              {
                title: 'EXPLORE',
                links: [
                  { label: 'HOME', on: goHome },
                  ...HEROES.map((h) => ({ label: h.name, on: () => goHero(h.key) }))
                ]
              },
              {
                title: 'PARTICIPATE',
                links: [
                  { label: 'PASSES & TICKETS', on: goPasses },
                  { label: 'REGISTER', on: () => openRegister() },
                  { label: 'MY PASS', on: goMyPass },
                  { label: 'FOOD & STAY', on: goFood },
                  { label: 'CERTIFICATE', on: goCertificate }
                ]
              }
            ] as { title: string; links: { label: string; on?: () => void; href?: string; download?: string }[] }[]).map((col) => (
              <div key={col.title} className="space-y-4">
                <p className="ft-head">{col.title}</p>
                <ul className="space-y-0.5 sm:space-y-2">
                  {col.links.map((l) => {
                    // phones: a taller tap area (py) with the gaps between links trimmed to match
                    const cls = 'font-plex text-[13px] font-bold tracking-wider text-slate-300 hover:text-white transition-colors py-2 sm:py-0';
                    return (
                      <li key={l.label}>
                        {l.on ? (
                          <button onClick={l.on} className={`${cls} text-left`}>{l.label}</button>
                        ) : l.href ? (
                          <a
                            href={l.href}
                            {...(l.download ? { download: l.download } : { target: '_blank', rel: 'noopener noreferrer' })}
                            className={`${cls} inline-flex items-center gap-1.5`}
                          >
                            {l.label} {l.download ? <CalendarPlus className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                          </a>
                        ) : (
                          <span className="font-plex text-[13px] font-semibold tracking-wider text-slate-400">{l.label}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {/* Social keys: the link an admin set in the panel (Events tab), else KPRIET's own page */}
            <div className="space-y-4">
              <p className="ft-head">FOLLOW</p>
              <div className="flex items-center gap-3">
                {(['youtube', 'instagram', 'linkedin'] as SocialId[]).map((id) => {
                  const net = SOCIAL_NETWORKS.find((n) => n.id === id)!;
                  const Icon = net.icon;
                  const href = SOCIAL[id] || SOCIAL_DEFAULTS[id];
                  return (
                    <a key={id} href={href} target="_blank" rel="noopener noreferrer" aria-label={`COSMOS'27 on ${net.label}`} title={net.label} className="soc-key">
                      <Icon className="w-[18px] h-[18px]" />
                    </a>
                  );
                })}
                {/* the college's own website */}
                <a href="https://kpriet.ac.in" target="_blank" rel="noopener noreferrer" aria-label="KPRIET website (kpriet.ac.in)" title="kpriet.ac.in" className="soc-key">
                  <Globe className="w-[18px] h-[18px]" />
                </a>
              </div>
            </div>
          </div>

          {/* The COSMOS'27 logo, centred and as wide as the page allows, fading into the dark at its foot */}
          <div className="ft-logo mt-8 mb-4 flex justify-center select-none" aria-hidden="true">
            <img src={BASE + 'assets/cosmos-logo.webp'} alt="" loading="lazy" decoding="async" draggable={false}
              className="h-auto w-auto max-w-[min(92%,880px)]" style={{ maxHeight: 'min(24vh, 300px)' }} />
          </div>

          <div className="h-px bg-slate-800/80" />

          {/* Bottom row */}
          {/* lg: room on the right for the floating AUDIO pill */}
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4 lg:pr-36">
            <p className="font-plex text-[11px] font-semibold tracking-[0.2em] text-slate-500 text-center sm:text-left">
              © 2027 COSMOS'27 · KPR INSTITUTE OF ENGINEERING AND TECHNOLOGY
            </p>
            <button
              onClick={goHome}
              className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 px-5 py-2.5 font-plex text-xs font-bold tracking-widest text-slate-200 hover:border-slate-500 hover:text-white"
            >
              HOME <ChevronRight className="w-4 h-4 -rotate-90" />
            </button>
          </div>
        </div>
      </footer>
      )}

      {/* ============ AUDIO PILL — bottom-right music toggle (phones use the action bar) ============ */}
      {gate === 'gone' && (
        // the music: a rainbow equalizer that moves with the real sound and sinks when muted
        <button
          onClick={toggleSound}
          aria-label={soundEnabled ? 'Mute music' : 'Play music'}
          aria-pressed={soundEnabled}
          className={`snd-btn hidden lg:grid fixed right-5 bottom-5 z-50 ${soundEnabled ? 'is-on' : ''}`}
        >
          <Equalizer levels={audioFX.levels} on={soundEnabled} width={98} height={36} bars={20} />
          <span className="snd-tip" aria-hidden="true">{soundEnabled ? 'Music on' : 'Music off'}</span>
        </button>
      )}

      {/* ============ PHONE ACTION BAR — thumb-reach navigation (hidden from the lg breakpoint up) ============ */}
      {gate === 'gone' && (
        <nav
          aria-label="Quick navigation"
          className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-700/70 bg-slate-950/95 px-2 pt-1.5 grid grid-cols-5 gap-1 items-center"
          style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
        >
          {([
            { label: 'HOME', icon: <Home className="w-5 h-5" />, on: goHome, current: !active && !subPage && (navSection === 'home' || navSection === 'contact'), tone: 'text-amber-400' },
            { label: 'LEADERS', icon: <Users className="w-5 h-5" />, on: goRoster, current: !!active || (!subPage && navSection === 'leaders'), tone: active ? t.text : 'text-cyan-400' },
            { label: 'PASSES', icon: <Ticket className="w-5 h-5" />, on: goPasses, current: !active && !subPage && navSection === 'passes', tone: 'text-fuchsia-400' }
          ] as const).map((b) => (
            <button
              key={b.label}
              onClick={b.on}
              aria-current={b.current ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[9px] font-mono font-bold tracking-widest active:scale-95 transition-colors duration-300 ${b.current ? b.tone : 'text-slate-400'}`}
            >
              {/* the "light": a glowing bar over the tab you are on, in that tab's colour */}
              <span
                aria-hidden="true"
                className={`absolute -top-1.5 inset-x-3 h-0.5 rounded-full bg-current shadow-[0_0_10px_currentColor] transition-opacity duration-300 ${b.current ? 'opacity-100' : 'opacity-0'}`}
              />
              {b.icon}
              {b.label}
            </button>
          ))}
          <button
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute music' : 'Play music'}
            className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[9px] font-mono font-bold tracking-widest text-slate-400 active:scale-95"
          >
            <Equalizer levels={audioFX.levels} on={soundEnabled} width={26} height={20} bars={7} mirror={false} />
            {soundEnabled ? 'SOUND' : 'MUTED'}
          </button>
          <button
            onClick={() => openRegister()}
            className={`key-white py-3 rounded-xl ${t.btn} text-[11px] font-black tracking-widest active:scale-95`}
          >
            REGISTER
          </button>
        </nav>
      )}

      {/* ============ CYBERTRON HUD — bottom-left tactical panels (home only, hidden on phones) ============ */}
      {gate === 'gone' && !active && !subPage && homePhase === 'hero' && (
        <div className="hud-flat fixed left-2.5 sm:left-5 bottom-2.5 sm:bottom-5 z-40 pointer-events-none hidden xl:flex flex-col gap-2 sm:gap-2.5 w-[min(60vw,270px)]">
          {/* SECTOR COORDINATES */}
          <div className="hud-panel-in relative overflow-hidden rounded-lg border border-cyan-400/30 bg-slate-950/80 px-3.5 py-2 sm:px-4 sm:py-2.5">
            <HudCorners />
            <div className="hud-scan pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-cyan-300/20 to-transparent" />
            <div className="flex items-center gap-1.5 text-[9px] font-mono tracking-[0.28em] text-cyan-300/80 uppercase">
              <Radio className="w-3 h-3" /> Sector Coordinates
            </div>
            <div className="mt-1 font-mono text-sm sm:text-base font-bold text-cyan-100 tracking-wide">
              11.0782° N, 77.1386° E
            </div>
            <div className="mt-0.5 text-[8px] font-mono tracking-[0.22em] text-slate-500 uppercase">KPRIET · Coimbatore</div>
          </div>
          {/* EVENT DATES (Feb 11 – 12, 2027) */}
          <div className="hud-panel-in relative overflow-hidden rounded-lg border border-amber-400/30 bg-slate-950/80 px-3.5 py-2 sm:px-4 sm:py-2.5" style={{ animationDelay: '.12s' }}>
            <HudCorners accent="amber" />
            <div className="hud-scan pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-amber-300/20 to-transparent" />
            <div className="flex items-center gap-1.5 text-[9px] font-mono tracking-[0.28em] text-amber-300/80 uppercase">
              <Calendar className="w-3 h-3" /> Event Dates
            </div>
            <div className="mt-1 flex items-center gap-2.5 font-mono font-bold text-amber-100">
              <span className="text-lg sm:text-xl">FEB 11</span>
              <span className="text-slate-600">—</span>
              <span className="text-lg sm:text-xl">FEB 12, 2027</span>
            </div>
            <div className="mt-0.5 text-[8px] font-mono tracking-[0.22em] text-slate-500 uppercase">Friday &amp; Saturday</div>
          </div>
        </div>
      )}

      {/* ============ Partner logos — bottom-right (home only) ============ */}
      {gate === 'gone' && !active && !subPage && homePhase === 'hero' && (
        <div
          className="hud-flat hud-panel-in fixed right-3 sm:right-8 lg:right-44 bottom-2 sm:bottom-4 z-40 pointer-events-none hidden xl:flex flex-col items-center"
          style={{ perspective: '900px' }}
        >
          <div className="flex flex-col items-center" style={{ transform: 'rotateY(-14deg)', transformOrigin: 'right center' }}>
            {/* sign board */}
            <div className="relative rounded-md border border-slate-500/40 bg-gradient-to-b from-slate-800/95 via-slate-900/95 to-slate-950/95 px-2 sm:px-5 pt-2 pb-2.5 sm:pt-3 sm:pb-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.65),0_0_28px_rgba(80,200,255,0.18)]">
              <HudCorners />
              <div className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-cyan-300/80 shadow-[0_0_12px_rgba(80,200,255,0.9)]" />
              <div className="hud-scan pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-cyan-300/15 to-transparent" />
              <div className="text-center text-[7px] sm:text-[9px] font-mono tracking-[0.4em] text-cyan-200/80 uppercase">Presented By</div>
              <div className="mt-1.5 sm:mt-2 flex items-center gap-1.5 sm:gap-4">
                <img src={BASE + 'assets/acmw.png'} alt="ACM-W" decoding="async" className="h-5 sm:h-11 w-auto object-contain" />
                <div className="w-px self-stretch bg-gradient-to-b from-transparent via-slate-400/50 to-transparent" />
                <img src={BASE + 'assets/nexora.png'} alt="NEXORA" decoding="async" className="h-6 sm:h-12 w-auto object-contain" />
              </div>
            </div>
            {/* stand posts */}
            <div className="flex w-[62%] justify-between">
              <div className="w-1 sm:w-1.5 h-6 sm:h-10 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-600" />
              <div className="w-1 sm:w-1.5 h-6 sm:h-10 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-600" />
            </div>
            {/* base foot + floor glow */}
            <div className="relative w-[78%] h-1.5 sm:h-2 rounded-sm bg-gradient-to-b from-slate-400 to-slate-700 shadow-[0_0_14px_rgba(80,200,255,0.35)]">
              <div className="absolute -inset-x-4 top-1 h-4 rounded-[50%] bg-cyan-400/20 blur-md" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
