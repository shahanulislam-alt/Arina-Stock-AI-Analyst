import React from 'react';
import type {UserProfile,MembershipTier} from '../types/auth.js';
interface PaymentSubscriptionModalProps {isOpen:boolean;onClose:()=>void;currentUser:UserProfile|null;onSubscriptionSuccess:(updatedUser:UserProfile)=>void;defaultTier?:MembershipTier;}
export const PaymentSubscriptionModal:React.FC<PaymentSubscriptionModalProps>=({isOpen,onClose})=>!isOpen?null:<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"><section role="dialog" aria-modal="true" aria-label="Membership status" className="max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-6 space-y-4 text-slate-100">
 <h2 className="text-xl font-bold">Membership temporarily unavailable</h2>
 <p>Registration and real payments are paused until secure account authentication and payment verification are implemented. No payment is required for the administrator.</p>
 <button className="rounded bg-cyan-800 px-4 py-2" onClick={onClose}>Close</button>
 </section></div>;
