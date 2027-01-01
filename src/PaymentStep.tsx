/* ------------------------------------------------------------------ *
 *  The payment step of a booking: a UPI QR for the exact amount, then the UPI reference number, the name on the
 *  paying account and a screenshot. Nothing here proves a payment; an admin checks it against the bank's
 *  record (admin panel, Payments). Who is paid: PAYEE in schedule.ts.
 * ------------------------------------------------------------------ */
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import QRCode from 'qrcode';
import { Download, ImageUp } from 'lucide-react';
import { PAYEE } from './schedule';

export type PaymentDetails = { utr: string; payer: string; shot: string };

// How long the QR can be seen, once per booking window: the time (`ends`) is kept by App.tsx, so going back or changing
// the pass does not restart it. The form below stays open after that: someone who paid in the last seconds must still be
// able to send their details. A QR that was saved or already opened in an app cannot be switched off from here.
export const QR_MS = 7 * 60 * 1000;

const upiQuery = (amount: number, note: string) =>
  `pa=${PAYEE.upi}&pn=${encodeURIComponent(PAYEE.name)}${PAYEE.mc ? `&mc=${PAYEE.mc}` : ''}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;

/* These buttons are shown only for a business UPI ID (PAYEE.mc). Payment apps refuse a payment that a website's link
   starts to a personal UPI ID ("You've exceeded the bank limit"), while the same payment scanned in the app goes through:
   for a personal ID, phones save the QR and open it from the app's scanner instead. The page never shows the ID itself.
   A plain upi:// link lets the phone choose the app: Android opens the one set as "Always", an iPhone picks one without
   asking (often WhatsApp). So each button asks for its own app: by package on Android, by the app's own link on an iPhone. */
const UPI_APPS = [
  { name: 'Google Pay', pkg: 'com.google.android.apps.nbu.paisa.user', ios: 'gpay://upi/pay' },
  { name: 'PhonePe', pkg: 'com.phonepe.app', ios: 'phonepe://pay' },
  { name: 'Paytm', pkg: 'net.one97.paytm', ios: 'paytmmp://pay' }
];
const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const appLink = (app: (typeof UPI_APPS)[number], query: string) =>
  IPHONE ? `${app.ios}?${query}` : `intent://pay?${query}#Intent;scheme=upi;package=${app.pkg};end`;

/* An iPhone puts a downloaded picture in Files, where payment apps do not look. Its share sheet has "Save Image", which
   puts it in Photos. Everywhere else the plain download is enough (Android's gallery shows it). */
const QR_FILE = 'cosmos27-payment-qr.png';
const saveQr = (e: MouseEvent, qr: string) => {
  if (!IPHONE || !navigator.canShare) return;
  const file = new File([Uint8Array.from(atob(qr.split(',')[1]), (c) => c.charCodeAt(0))], QR_FILE, { type: 'image/png' });
  if (!navigator.canShare({ files: [file] })) return;
  e.preventDefault();
  navigator.share({ files: [file] }).catch(() => {});   // closing the sheet is not an error
};

// The screenshot, made small in the browser: still easy to read, but a fraction of the phone's file.
// The server takes at most 400,000 characters.
const shrinkShot = async (file: File): Promise<string> => {
  if (file.size > 25 * 1024 * 1024) throw new Error('That picture is over 25 MB. Please choose the screenshot itself.');
  // some browsers open a picture one way and not the other
  const bmp = await createImageBitmap(file).catch(async () => {
    const im = new Image(), url = URL.createObjectURL(file);
    im.src = url;
    try { await im.decode(); } catch { throw new Error('This picture could not be opened. Please use a JPG or PNG screenshot.'); } finally { URL.revokeObjectURL(url); }
    return im;
  });
  try {
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    for (const side of [1400, 1150, 900, 700]) {
      const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(bmp, 0, 0, c.width, c.height);
      for (const q of [0.75, 0.6]) {
        let out = c.toDataURL('image/webp', q);
        if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);   // browsers that cannot write WebP
        if (out.length <= 200_000) return out;
      }
    }
  } finally { if ('close' in bmp) bmp.close(); }
  throw new Error('This picture could not be made small enough. Please try another screenshot.');
};

export default function PaymentStep({ amount, note, ends, busy, onBack, onDone }: {
  amount: number; note: string; ends: number; busy: boolean; onBack: () => void; onDone: (d: PaymentDetails) => void;
}) {
  const [qr, setQr] = useState('');
  const [utr, setUtr] = useState(''), [utr2, setUtr2] = useState(''), [payer, setPayer] = useState(''), [shot, setShot] = useState('');
  const [shotError, setShotError] = useState(''), [reading, setReading] = useState(false);
  const [tried, setTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // counted from the clock, not by ticks: phones pause this page while the payment app is open
  const [left, setLeft] = useState(() => Math.max(0, ends - Date.now()));
  useEffect(() => {
    const tick = () => setLeft(Math.min(QR_MS, Math.max(0, ends - Date.now())));
    tick();
    const t = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [ends]);
  const over = left <= 0, secs = Math.ceil(left / 1000), clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const query = upiQuery(amount, note), link = `upi://pay?${query}`, price = '₹' + amount.toLocaleString('en-IN');
  useEffect(() => {
    let on = true;
    QRCode.toDataURL(link, { width: 640, margin: 2, errorCorrectionLevel: 'M' }).then((u) => { if (on) setQr(u); }, () => {});
    return () => { on = false; };
  }, [link]);

  // the window keeps the form's scroll position, so on phones the QR would start off screen
  useEffect(() => { form.current?.closest('.reg-scroll')?.scrollTo(0, 0); }, []);

  // our own messages, under the box they belong to; each leaves as soon as its box is right
  const errors = {
    utr: !utr ? 'Please enter the UPI reference number.' : utr.length !== 12 ? `The UPI reference number has 12 digits. You entered ${utr.length}.` : '',
    utr2: !utr2 ? 'Please enter the UPI reference number again.' : utr2 !== utr ? 'The two UPI reference numbers do not match. Please check them.' : '',
    payer: payer.trim().length < 2 ? 'Please enter the name on the account that paid.' : '',
    shot: shotError || (shot ? '' : 'Please add the screenshot of your payment.')
  };
  // a repeated ID that has already gone wrong says so while it is typed
  const differs = utr.length === 12 && !utr.startsWith(utr2);
  const show = (k: keyof typeof errors) => (tried || (k === 'shot' && !!shotError) || (k === 'utr2' && differs) ? errors[k] : '');
  const same = utr.length === 12 && utr2 === utr;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy || reading) return;
    if (errors.utr || errors.utr2 || errors.payer || errors.shot) {
      setTried(true);
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    onDone({ utr, payer: payer.trim(), shot });
  };
  const pick = async (file?: File) => {
    if (!file) return;
    setReading(true); setShotError('');
    try { setShot(await shrinkShot(file)); } catch (e) { setShot(''); setShotError((e as Error).message); }
    setReading(false);
  };
  // three ways in: the button, a picture dropped on it, or one that was copied (Ctrl + V anywhere on this step)
  const file = useRef<HTMLInputElement>(null), [over2, setOver2] = useState(false);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) { e.preventDefault(); void pickRef.current(f); }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, []);

  return (
    <form ref={form} className="ps" onSubmit={submit} noValidate>
      <div className="reg-band">
        <p>Payment</p>
        <h3>Pay {price}</h3>
        <span>{over ? 'The time to pay has ended.' : 'Pay with any UPI app, then fill in the details below to get your pass.'}</span>
      </div>
      <div className="rd-cols">
        <div className="reg-tk">
          <div className="reg-tk-top ps-qr">
            <small>{over ? 'Payment time ended' : 'Scan to pay'}</small>
            <b>{PAYEE.name}</b>
            {over ? <div className="ps-qr-wait ps-over">
              <p role="alert"><b>7 minutes are over</b>Not paid yet? Close this window, click Register again and fill in your details again.</p>
              <p><strong>Already paid?</strong> Do not pay again. Fill in the payment details below.</p>
            </div> : <>
              {qr ? <img src={qr} alt={`UPI QR code to pay ${price} to ${PAYEE.name}`} /> : <div className="ps-qr-wait" />}
              <p className={`ps-clock ${secs <= 60 ? 'is-low' : ''}`}>Pay within <b role="timer">{clock}</b></p>
            </>}
          </div>
          <div className="reg-tk-low ps-how">
            <dl>
              <div><dt>Amount</dt><dd>{price}</dd></div>
            </dl>
            {over ? null : PAYEE.mc ? <div className="ps-apps" role="group" aria-label="Pay with an app on this phone">
              <p>Pay with an app on this phone</p>
              {UPI_APPS.map((a) => <a key={a.name} className="ps-app" href={appLink(a, query)}>{a.name}</a>)}
              <a className="ps-app ps-app-any" href={link}>Other UPI app</a>
            </div> : <div className="ps-apps ps-steps">
              <p>Paying on this phone?</p>
              <ol>
                <li>Save the QR to your phone{IPHONE && <>: tap <b>Save QR</b>, then <b>Save Image</b></>}.</li>
                <li>Open Google Pay, PhonePe or any UPI app, open its scanner and choose the saved QR from your photos.</li>
                <li>Check the name <b>{PAYEE.name}</b> and the amount <b>{price}</b>, then pay.</li>
                <li>Come back here and fill in the details below.</li>
              </ol>
              {qr && <a className="ps-app ps-save" href={qr} download={QR_FILE} onClick={(e) => saveQr(e, qr)}><Download aria-hidden="true" />Save QR</a>}
            </div>}
          </div>
        </div>
        <div className="ps-form">
          <div>
            <label className="reg-lbl" htmlFor="ps-utr">UPI reference number (UTR)</label>
            <input id="ps-utr" inputMode="numeric" autoComplete="off" placeholder="12 digits" value={utr}
              onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
              aria-invalid={!!show('utr')} aria-describedby={show('utr') ? 'ps-utr-err' : 'ps-utr-tip'} />
            {show('utr') ? <p id="ps-utr-err" className="reg-err" role="alert">{show('utr')}</p>
              : <p id="ps-utr-tip" className="ps-tip">In your UPI app, open the payment and look for UPI Ref No, UTR or UPI transaction ID.</p>}
          </div>
          <div>
            <label className="reg-lbl" htmlFor="ps-utr2">Confirm UPI reference number (UTR)</label>
            <input id="ps-utr2" inputMode="numeric" autoComplete="off" placeholder="Enter the 12 digits again" value={utr2}
              onChange={(e) => setUtr2(e.target.value.replace(/\D/g, '').slice(0, 12))}
              aria-invalid={!!show('utr2')} aria-describedby={show('utr2') ? 'ps-utr2-err' : same ? 'ps-utr2-ok' : undefined} />
            {show('utr2') ? <p id="ps-utr2-err" className="reg-err" role="alert">{show('utr2')}</p>
              : same && <p id="ps-utr2-ok" className="ps-tip ps-same" role="status">Both UPI reference numbers match.</p>}
          </div>
          <div>
            <label className="reg-lbl" htmlFor="ps-payer">Name on the account that paid</label>
            <input id="ps-payer" autoComplete="off" maxLength={80} placeholder="As shown in the UPI app" value={payer}
              onChange={(e) => setPayer(e.target.value)}
              aria-invalid={!!show('payer')} aria-describedby={show('payer') ? 'ps-payer-err' : undefined} />
            {show('payer') && <p id="ps-payer-err" className="reg-err" role="alert">{show('payer')}</p>}
          </div>
          <div>
            <span className="reg-lbl" id="ps-shot-l">Payment screenshot</span>
            <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true"
              onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" className={`ps-shot ${show('shot') ? 'is-bad' : ''} ${over2 ? 'is-over' : ''}`} onClick={() => file.current?.click()}
              aria-labelledby="ps-shot-l ps-shot-t" aria-invalid={!!show('shot')} aria-describedby={show('shot') ? 'ps-shot-err' : undefined}
              onDragOver={(e) => { e.preventDefault(); setOver2(true); }} onDragLeave={() => setOver2(false)}
              onDrop={(e) => { e.preventDefault(); setOver2(false); void pick(e.dataTransfer.files[0]); }}>
              {shot ? <img src={shot} alt="" /> : <ImageUp aria-hidden="true" />}
              <span id="ps-shot-t">{reading ? 'Reading the picture…' : shot ? 'Change screenshot' : 'Choose screenshot'}<small>or drop or paste it here</small></span>
            </button>
            {show('shot') && <p id="ps-shot-err" className="reg-err" role="alert">{show('shot')}</p>}
          </div>
          <p className="ps-tip">Your pass works straight away. It is cancelled if the organisers cannot find this payment.</p>
          <div className="reg-acts">
            <button type="submit" className="tfb tfb-gold reg-go" disabled={busy}>{busy ? 'Saving…' : 'Get my pass'}</button>
            <button type="button" className="reg-cancel" onClick={onBack} disabled={busy}>Back</button>
          </div>
        </div>
      </div>
    </form>
  );
}
