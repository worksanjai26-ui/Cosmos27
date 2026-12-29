/* ------------------------------------------------------------------ *
 *  The payment step of a booking: a UPI QR for the exact amount, then the UPI reference number, the name on the
 *  paying account and a screenshot. Nothing here proves a payment; an admin checks it against the bank's
 *  record (admin panel, Payments). Who is paid: PAYEE in schedule.ts.
 * ------------------------------------------------------------------ */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, ImageUp } from 'lucide-react';
import { PAYEE } from './schedule';

export type PaymentDetails = { utr: string; payer: string; shot: string };

const upiQuery = (amount: number, note: string) =>
  `pa=${PAYEE.upi}&pn=${encodeURIComponent(PAYEE.name)}${PAYEE.mc ? `&mc=${PAYEE.mc}` : ''}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;

/* These buttons are shown only for a business UPI ID (PAYEE.mc). Payment apps refuse a payment that a website's link
   starts to a personal UPI ID ("You've exceeded the bank limit"), while the same payment scanned or typed in the app goes
   through: for a personal ID, phones get steps to pay from inside the app instead.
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

// The screenshot, made small in the browser: still easy to read, but a fraction of the phone's file.
// The server takes at most 400,000 characters.
const shrinkShot = async (file: File): Promise<string> => {
  if (file.size > 25 * 1024 * 1024) throw new Error('That picture is over 25 MB. Please choose the screenshot itself.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('This picture could not be opened. Please use a JPG or PNG screenshot.'); });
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
  } finally { bmp.close?.(); }
  throw new Error('This picture could not be made small enough. Please try another screenshot.');
};

export default function PaymentStep({ amount, note, busy, onBack, onDone }: {
  amount: number; note: string; busy: boolean; onBack: () => void; onDone: (d: PaymentDetails) => void;
}) {
  const [qr, setQr] = useState('');
  const [utr, setUtr] = useState(''), [utr2, setUtr2] = useState(''), [payer, setPayer] = useState(''), [shot, setShot] = useState('');
  const [shotError, setShotError] = useState(''), [reading, setReading] = useState(false);
  const [tried, setTried] = useState(false), [copied, setCopied] = useState(false);
  const form = useRef<HTMLFormElement>(null);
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
  const copy = () => navigator.clipboard?.writeText(PAYEE.upi).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }, () => {});

  return (
    <form ref={form} className="ps" onSubmit={submit} noValidate>
      <div className="reg-band">
        <p>Payment</p>
        <h3>Pay {price}</h3>
        <span>Pay with any UPI app, then fill in the details below to get your pass.</span>
      </div>
      <div className="rd-cols">
        <div className="reg-tk">
          <div className="reg-tk-top ps-qr">
            <small>Scan to pay</small>
            <b>{PAYEE.name}</b>
            {qr ? <img src={qr} alt={`UPI QR code to pay ${price} to ${PAYEE.name}`} /> : <div className="ps-qr-wait" />}
          </div>
          <div className="reg-tk-low ps-how">
            <dl>
              <div><dt>Amount</dt><dd>{price}</dd></div>
              <div><dt>UPI ID</dt><dd><button type="button" className="ps-copy" onClick={copy} aria-label={`Copy UPI ID ${PAYEE.upi}`}>{copied ? 'Copied' : PAYEE.upi}<Copy aria-hidden="true" /></button></dd></div>
            </dl>
            {PAYEE.mc ? <div className="ps-apps" role="group" aria-label="Pay with an app on this phone">
              <p>Pay with an app on this phone</p>
              {UPI_APPS.map((a) => <a key={a.name} className="ps-app" href={appLink(a, query)}>{a.name}</a>)}
              <a className="ps-app ps-app-any" href={link}>Other UPI app</a>
            </div> : <div className="ps-apps ps-steps">
              <p>Paying on this phone?</p>
              <ol>
                <li>Copy the UPI ID.</li>
                <li>Open Google Pay, PhonePe or any UPI app and choose to pay a UPI ID.</li>
                <li>Paste it, check the name <b>{PAYEE.name}</b> and pay exactly <b>{price}</b>.</li>
                <li>Come back here and fill in the details below.</li>
              </ol>
              <button type="button" className="ps-app" onClick={copy}><Copy aria-hidden="true" />{copied ? 'UPI ID copied' : 'Copy UPI ID'}</button>
              {qr && <a className="ps-app ps-app-any" href={qr} download="cosmos27-payment-qr.png"><Download aria-hidden="true" />Save QR</a>}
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
            <label className={`ps-shot ${show('shot') ? 'is-bad' : ''}`}>
              <input type="file" accept="image/*" aria-labelledby="ps-shot-l" aria-invalid={!!show('shot')} aria-describedby={show('shot') ? 'ps-shot-err' : undefined}
                onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              {shot ? <img src={shot} alt="Your payment screenshot" /> : <ImageUp aria-hidden="true" />}
              <span>{reading ? 'Reading the picture…' : shot ? 'Change screenshot' : 'Choose screenshot'}</span>
            </label>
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
