'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/ui/phone-input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { submitContact } from '@/actions/contact/submit-contact';
import { CONTACT_LIMITS, contactFieldErrors, contactSchema, type ContactField } from '@/lib/contact-schema';
import { Send, CheckCircle2 } from 'lucide-react';
import { Turnstile } from '@/components/turnstile';

type FormErrors = Partial<Record<ContactField, string>>;

type FormState = {
  fullName: string;
  email: string;
  phoneNumber: string;
  message: string;
};

const initialState: FormState = {
  fullName: '',
  email: '',
  phoneNumber: '',
  message: '',
};

export function ContactForm({ turnstileSiteKey }: { turnstileSiteKey?: string | null }) {
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);

  const handleChange = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({});

    const validation = contactSchema.safeParse(form);

    if (!validation.success) {
      const fieldErrors = contactFieldErrors(validation.error);
      setErrors(fieldErrors);
      document.getElementById(Object.keys(fieldErrors)[0])?.focus();
      return;
    }

    if (turnstileSiteKey && !captchaToken) {
      toast.error('Please complete the check below the message.');
      return;
    }

    setIsLoading(true);

    try {
      const result = await submitContact(validation.data, captchaToken);
      setCaptchaReset((n) => n + 1); // a token works once

      if ('error' in result) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        else toast.error(result.error);
        return;
      }

      setSubmitted(true);
      toast.success('Message sent successfully!');
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (submitted) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-4">
          <CheckCircle2 className="h-16 w-16 text-green-500" />
          <h3 className="text-2xl font-semibold">Message Sent!</h3>
          <p className="text-muted-foreground max-w-sm">
            Thank you for reaching out. We&apos;ve received your message and will get back to you as soon as possible.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setSubmitted(false);
              setForm(initialState);
            }}
          >
            Send Another Message
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Send us a Message</CardTitle>
        <CardDescription>
          Fill out the form below and we&apos;ll get back to you within 24 hours.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName" className={errors.fullName ? 'text-destructive' : ''}>
                Full Name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="fullName"
                name="fullName"
                placeholder="John Doe"
                autoComplete="name"
                maxLength={CONTACT_LIMITS.name}
                value={form.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                disabled={isLoading}
                aria-invalid={!!errors.fullName}
                aria-describedby={errors.fullName ? 'fullName-error' : undefined}
              />
              {errors.fullName && (
                <p id="fullName-error" className="text-sm text-destructive">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className={errors.email ? 'text-destructive' : ''}>
                Email Address <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                maxLength={CONTACT_LIMITS.email}
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                disabled={isLoading}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
              {errors.email && (
                <p id="email-error" className="text-sm text-destructive">
                  {errors.email}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phoneNumber" className={errors.phoneNumber ? 'text-destructive' : ''}>
              Phone Number (optional)
            </Label>
            <PhoneInput
              id="phoneNumber"
              placeholder="+971 50 123 4567"
              autoComplete="tel"
              value={form.phoneNumber || undefined}
              onChange={(value) => handleChange('phoneNumber', value ?? '')}
              disabled={isLoading}
              error={!!errors.phoneNumber}
              aria-invalid={!!errors.phoneNumber}
              aria-describedby={errors.phoneNumber ? 'phoneNumber-error' : undefined}
            />
            {errors.phoneNumber && (
              <p id="phoneNumber-error" className="text-sm text-destructive">
                {errors.phoneNumber}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="message" className={errors.message ? 'text-destructive' : ''}>
              Message <span aria-hidden="true">*</span>
            </Label>
            <Textarea
              id="message"
              name="message"
              placeholder="Tell us how we can help you..."
              rows={5}
              maxLength={CONTACT_LIMITS.message}
              value={form.message}
              onChange={(e) => handleChange('message', e.target.value)}
              disabled={isLoading}
              aria-invalid={!!errors.message}
              aria-describedby={errors.message ? 'message-error' : undefined}
            />
            <div className="flex justify-between gap-4">
              {errors.message ? (
                <p id="message-error" className="text-sm text-destructive">
                  {errors.message}
                </p>
              ) : <span />}
              <span className="text-xs text-muted-foreground tabular-nums">
                {form.message.length}/{CONTACT_LIMITS.message}
              </span>
            </div>
          </div>

          {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} onToken={setCaptchaToken} resetKey={captchaReset} />}

          <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
            {isLoading ? (
              'Sending...'
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Send Message
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
