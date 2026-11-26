export type MembershipTier = 'FREE' | 'PRO' | 'INSTITUTIONAL';

export interface SubscriptionInfo {
  tier: MembershipTier;
  planName: string;
  status: 'ACTIVE' | 'EXPIRED' | 'TRIAL';
  expiresAt: string;
  paymentMethod?: 'bKash' | 'Nagad' | 'Rocket' | 'Bank Card';
  transactionId?: string;
  amountBdt?: number;
  paidAt?: string;
}

export type PaymentGatewayType = 'bKash' | 'Bank Card' | 'Nagad' | 'Rocket';

export type SubscriptionRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DECLINED' | 'UNAPPROVED';

export interface SubscriptionPaymentRequest {
  id: string;
  email: string;
  userName: string;
  requestedTier: MembershipTier;
  planName: string;
  gateway: PaymentGatewayType;
  transactionId: string;
  senderPhoneOrCard: string;
  amountBdt: number;
  durationMonths: number;
  submittedAt: string;
  status: SubscriptionRequestStatus;
  requestType?: 'SIGNUP' | 'SUBSCRIPTION';
  passwordHash?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
  notes?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  avatarUrl?: string;
  role?: string;
  membership?: SubscriptionInfo;
  membershipTier?: MembershipTier;
  isOwner?: boolean;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: UserProfile | null;
}


