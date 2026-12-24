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
import { CircleCheck, CircleX, Clock, LoaderCircle, Lock } from 'lucide-react';

export const PAYMENT_GATEWAY_OPEN = false;
export type PaymentStatus = 'due' | 'processing' | 'paid' | 'failed';

const LOOK: Record<PaymentStatus, { label: string; note: string; Icon: typeof Clock }> = {
  due: { label: 'Payment due', note: 'Online payment is not open yet. Your fee is collected separately by the organisers.', Icon: Clock },
  processing: { label: 'Processing', note: 'Waiting for the payment to be confirmed. Do not pay again.', Icon: LoaderCircle },
  paid: { label: 'Paid', note: 'Your payment has been confirmed.', Icon: CircleCheck },
  failed: { label: 'Payment failed', note: 'Nothing was taken for this pass. Try the payment again.', Icon: CircleX }
};

export default function PaymentPanel({ amount, status = 'due', onPay }: { amount: string; status?: PaymentStatus; onPay?: () => void }) {
  const { label, note, Icon } = LOOK[status];
  const canPay = PAYMENT_GATEWAY_OPEN && !!onPay && (status === 'due' || status === 'failed');
  return (
    <section className={`pay pay-${status}`} aria-label="Payment">
      <div className="pay-top">
        <span className="pay-chip" role="status"><Icon aria-hidden="true" />{label}</span>
        <b>{amount}<small>excl. GST</small></b>
      </div>
      <p>{note}</p>
      <button type="button" className="pay-go" disabled={!canPay} onClick={onPay}>
        <Lock aria-hidden="true" />{PAYMENT_GATEWAY_OPEN ? 'Pay securely' : 'Online payment opens soon'}
      </button>
    </section>
  );
}
