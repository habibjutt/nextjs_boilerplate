import { appConfig } from './config';
import { sendMail } from './email-provider';
import type { SendEmailRequest, OTPEmailData, ResetPasswordEmailData, PaymentReceiptEmailData, PaymentFailedEmailData, DeleteAccountEmailData, WelcomeEmailData, SubscriptionEmailData, EmailChangeVerificationData, EmailChangeNotificationData } from './email-templates/types';
import { getOTPEmailTemplate } from './email-templates/otp-template';
import { getResetPasswordTemplate } from './email-templates/reset-password-template';
import { getPaymentReceiptTemplate } from './email-templates/payment-receipt-template';
import { getWelcomeEmailTemplate } from './email-templates/welcome-template';
import { getSubscriptionEmailTemplate } from './email-templates/subscription-template';
import { getEmailChangeVerificationTemplate } from './email-templates/email-change-verification-template';
import { getPaymentFailedTemplate } from './email-templates/payment-failed-template';
import { getDeleteAccountConfirmationTemplate, getAccountDeletedTemplate } from './email-templates/delete-account-templates';
import { getAccountExistsTemplate } from './email-templates/account-exists-template';
import { getEmailChangeNotificationTemplate } from './email-templates/email-change-notification-template';

export class EmailService {
  async sendEmail(request: SendEmailRequest): Promise<void> {
    const { type, data, recipients, subject } = request;
    
    let htmlContent: string;
    let emailSubject: string;

    switch (type) {
      case 'otp':
        htmlContent = getOTPEmailTemplate(data as OTPEmailData);
        emailSubject = subject || 'Your Verification Code';
        break;
      case 'reset_password':
        htmlContent = getResetPasswordTemplate(data as ResetPasswordEmailData);
        emailSubject = subject || 'Reset Your Password';
        break;
      case 'payment_receipt': {
        const receiptData = data as PaymentReceiptEmailData;
        const normalizedReceipt = {
          ...receiptData,
          transactionId: receiptData.transactionId || receiptData.invoiceId || '',
        };
        htmlContent = getPaymentReceiptTemplate(normalizedReceipt);
        emailSubject = subject || 'Payment Receipt';
        break;
      }
      case 'welcome':
        htmlContent = getWelcomeEmailTemplate(data as WelcomeEmailData);
        emailSubject = subject || 'Welcome!';
        break;
      case 'subscription_created':
        htmlContent = getSubscriptionEmailTemplate(data as SubscriptionEmailData, 'created');
        emailSubject = subject || 'Subscription Confirmed';
        break;
      case 'subscription_cancelled':
        htmlContent = getSubscriptionEmailTemplate(data as SubscriptionEmailData, 'cancelled');
        emailSubject = subject || 'Subscription Cancelled';
        break;
      case 'trial_started':
        htmlContent = getSubscriptionEmailTemplate(data as SubscriptionEmailData, 'trial_started');
        emailSubject = subject || 'Your free trial has started';
        break;
      case 'trial_ending':
        htmlContent = getSubscriptionEmailTemplate(data as SubscriptionEmailData, 'trial_ending');
        emailSubject = subject || 'Your free trial ends soon';
        break;
      case 'plan_changed':
        htmlContent = getSubscriptionEmailTemplate(data as SubscriptionEmailData, 'plan_changed');
        emailSubject = subject || 'Your plan has changed';
        break;
      case 'cancellation_scheduled':
        htmlContent = getSubscriptionEmailTemplate(data as SubscriptionEmailData, 'cancellation_scheduled');
        emailSubject = subject || 'Your subscription will end';
        break;
      case 'email_change_verification':
        htmlContent = getEmailChangeVerificationTemplate(data as EmailChangeVerificationData);
        emailSubject = subject || 'Verify Your New Email Address';
        break;
      case 'email_change_notification':
        htmlContent = getEmailChangeNotificationTemplate(data as EmailChangeNotificationData);
        emailSubject = subject || 'Email Change Requested';
        break;
      case 'payment_failed':
        htmlContent = getPaymentFailedTemplate(data as PaymentFailedEmailData);
        emailSubject = subject || `Action needed: your ${appConfig.name} payment failed`;
        break;
      case 'delete_account_confirmation':
        htmlContent = getDeleteAccountConfirmationTemplate(data as DeleteAccountEmailData);
        emailSubject = subject || `Confirm deleting your ${appConfig.name} account`;
        break;
      case 'account_deleted':
        htmlContent = getAccountDeletedTemplate(data as DeleteAccountEmailData);
        emailSubject = subject || `Your ${appConfig.name} account has been deleted`;
        break;
      case 'account_exists':
        htmlContent = getAccountExistsTemplate(data);
        emailSubject = subject || `Sign-up attempt on your ${appConfig.name} account`;
        break;
      default:
        throw new Error(`Unsupported email type: ${type}`);
    }

    await sendMail({
      to: recipients?.[0] || (data as { recipientEmail: string }).recipientEmail,
      subject: emailSubject,
      html: htmlContent,
    });
  }
}
