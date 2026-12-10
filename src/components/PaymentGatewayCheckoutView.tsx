import React from 'react';
import type {UserProfile} from '../types/auth.js';
interface PaymentGatewayCheckoutViewProps {currentUser:UserProfile|null;onPaymentSubmitted?:()=>void;onNavigateToTab?:(tab:string)=>void;}
export const PaymentGatewayCheckoutView:React.FC<PaymentGatewayCheckoutViewProps>=({onNavigateToTab})=><section className="rounded-xl border border-slate-700 bg-slate-900 p-6 space-y-3 text-slate-100">
 <h2 className="text-xl font-bold text-cyan-300">Membership and payment</h2>
 <p className="text-amber-300">Payment processing is paused during security maintenance. Do not send money or enter card numbers, CVV, PINs or OTPs.</p>
 <p>Existing administrator approval records remain available in the Approval Desk. Subscriber access requires a secure server-side identity system and verified merchant transactions.</p>
 {onNavigateToTab&&<button className="rounded bg-slate-800 p-2" onClick={()=>onNavigateToTab('overview')}>Return to market overview</button>}
 </section>;
