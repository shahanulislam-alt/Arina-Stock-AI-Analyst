import { playMode } from "../platform.js";
import React from "react";
import {
  Lock,
  Crown,
  CheckCircle2,
  Shield,
  Smartphone,
  ArrowRight,
  LogIn,
  TrendingUp,
  Zap,
  BarChart2,
  Layers,
} from "lucide-react";
import { UserProfile } from "../types/auth.js";

interface SubscriptionLockViewProps {
  featureName: string;
  featureDescription?: string;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onOpenPayment: () => void;
}

export const SubscriptionLockView: React.FC<SubscriptionLockViewProps> = ({
  featureName,
  featureDescription,
  currentUser,
  onOpenAuth,
  onOpenPayment,
}) => {
  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 space-y-4">
      <Lock className="text-amber-300" />
      <h2 className="font-semibold text-xl">{featureName}</h2>
      <p className="text-slate-300">
        This tool requires an active membership. The market overview is free.
      </p>
      <div className="flex flex-wrap gap-3">
        {!currentUser && (
          <button
            className="rounded-lg bg-cyan-300 text-slate-950 font-semibold px-4 py-3"
            onClick={onOpenAuth}
          >
            Sign in
          </button>
        )}
        {!playMode && (
          <button
            className="border rounded-lg border-slate-600 px-4 py-3"
            onClick={onOpenPayment}
          >
            View membership
          </button>
        )}
        <a className="py-3 text-cyan-300" href="#overview">
          Market overview
        </a>
      </div>
    </section>
  );
};
