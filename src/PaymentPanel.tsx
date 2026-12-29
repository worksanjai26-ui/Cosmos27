/* ------------------------------------------------------------------ *
 *  Payment, ready for a gateway but not connected to one.
 *
 *  To connect a gateway later:
 *    1. have the server create the order and verify the gateway's signature
 *       (never trust an amount or a "paid" message from the browser);
 *    2. set PAYMENT_GATEWAY_OPEN to true and open the gateway's own checkout
 *       in `onPay`;
 *    3. pass the status the server reports to <PaymentPanel />.
 *  No card or bank detail is ever typed into this site.
 * ------------------------------------------------------------------ */
import type { ReactNode } from 'react';
import { CircleCheck, CircleX, Clock, LoaderCircle, Lock } from 'lucide-react';

export const PAYMENT_GATEWAY_OPEN = false;
export type PaymentStatus = 'due' | 'processing' | 'checking' | 'paid' | 'failed';

const LOOK: Record<PaymentStatus, { label: string; note: string; Icon: typeof Clock }> = {
  due: { label: 'Not paid yet', note: 'Online payment is not open yet. The organisers collect the fee separately.', Icon: Clock },
  processing: { label: 'Processing', note: 'Waiting for the payment to be confirmed. Do not pay again.', Icon: LoaderCircle },
  checking: { label: 'Payment being checked', note: 'We have your payment details, so your pass works now. It is cancelled if the organisers cannot find the payment.', Icon: Clock },
  paid: { label: 'Paid', note: 'Your payment has been confirmed.', Icon: CircleCheck },
  failed: { label: 'Payment failed', note: 'Nothing was taken for this pass. Try the payment again.', Icon: CircleX }
};

/* `children` is the price, line by line. The pay button shows only once a gateway is connected. */
export default function PaymentPanel({ children, status = 'due', onPay }: { children: ReactNode; status?: PaymentStatus; onPay?: () => void }) {
  const { label, note, Icon } = LOOK[status];
  const canPay = PAYMENT_GATEWAY_OPEN && !!onPay && (status === 'due' || status === 'failed');
  return (
    <section className={`pay pay-${status}`} aria-label="Payment">
      <p className="pay-state" role="status"><Icon aria-hidden="true" />{label}</p>
      {children}
      <p className="pay-note">{note}</p>
      {canPay && <button type="button" className="pay-go" onClick={onPay}><Lock aria-hidden="true" />Pay securely</button>}
    </section>
  );
}
