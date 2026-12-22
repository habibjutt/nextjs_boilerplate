export type EmailType = 'otp' | 'reset_password' | 'payment_receipt' | 'welcome' | 'subscription_created' | 'subscription_cancelled' | 'email_change_verification' | 'email_change_notification' | 'account_exists' | 'payment_failed' | 'trial_started' | 'trial_ending' | 'plan_changed' | 'cancellation_scheduled' | 'delete_account_confirmation' | 'account_deleted';

export interface BaseEmailData {
  recipientEmail: string;
  recipientName?: string;
}

export interface OTPEmailData extends BaseEmailData {
  otp: string;
  expiryMinutes?: number;
}

export interface ResetPasswordEmailData extends BaseEmailData {
  resetToken: string;
  resetUrl: string;
  expiryHours?: number;
}

export interface WelcomeEmailData extends BaseEmailData {
  userName: string;
}

export interface PaymentReceiptEmailData extends BaseEmailData {
  transactionId?: string;
  invoiceId?: string;
  amount: number;
  currency?: string;
  paymentDate: string;
  description?: string;
}

export interface SubscriptionEmailData extends BaseEmailData {
  planName?: string;
  currentPeriodEnd?: string;
  trialEnd?: string; // human readable date
  trialDays?: number;
  priceText?: string; // e.g. "$19.00 / month"
  previousPlanName?: string;
  endDate?: string; // when a scheduled cancellation takes effect
}

export interface DeleteAccountEmailData extends BaseEmailData {
  confirmUrl?: string; // omitted for the "account deleted" notice
  expiryMinutes?: number;
}

export interface PaymentFailedEmailData extends BaseEmailData {
  planName?: string;
  amount: number; // cents
  currency?: string;
  nextAttempt?: string; // human readable date, when Stripe will retry
}

export interface EmailChangeVerificationData extends BaseEmailData {
  newEmail: string;
  verificationUrl: string;
  expiryHours?: number;
}

export interface EmailChangeNotificationData extends BaseEmailData {
  newEmail: string;
}

export interface BookingUpdateEmailData {
  recipientName?: string;
  bookingId: string;
  activityName: string;
  status: string;
  updateMessage: string;
}

export interface ContactFormEmailData {
  fullName: string;
  email: string;
  phoneNumber?: string;
  message: string;
}

export interface BookingConfirmationEmailData {
  bookingId: string;
  activityName: string;
  bookingDate: string;
  numberOfPeople: number;
  totalAmount: number;
  currency?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
}

export type EmailData = OTPEmailData | ResetPasswordEmailData | PaymentReceiptEmailData | WelcomeEmailData | SubscriptionEmailData | EmailChangeVerificationData | EmailChangeNotificationData | PaymentFailedEmailData | DeleteAccountEmailData;

export interface SendEmailRequest {
  type: EmailType;
  data: EmailData;
  subject?: string;
  recipients?: string[];
}
