"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { IconLock } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { previewEmailAction, resetEmailAction, saveEmailAction, sendTestEmailAction } from "@/actions/emails/email-actions";
import type { EmailDetail } from "@/lib/email/admin";
import { savePayload } from "@/lib/email/save-payload";

type Preview = { subject: string; html: string };

export function EmailEditor({ email }: { email: EmailDetail }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(email.parts.map((p) => [p.key, p.value])));
  const [enabled, setEnabled] = useState(email.enabled);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, start] = useTransition();
  const fields = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const lastFocused = useRef<string | null>(null);
  const requestId = useRef(0);

  // Live preview, about 400 ms after the last keystroke. Late answers from older requests are dropped.
  useEffect(() => {
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      const res = await previewEmailAction(email.key, values);
      if (id !== requestId.current) return;
      if ("error" in res && typeof res.error === "string") return;
      if ("html" in res) {
        setPreview({ subject: res.subject, html: res.html });
        setErrors(res.errors ?? {});
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [email.key, values]);

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const insertVariable = (name: string) => {
    const key = lastFocused.current ?? email.parts.find((p) => p.kind !== "line")?.key ?? email.parts[0].key;
    const el = fields.current[key];
    const text = `{{${name}}}`;
    const current = values[key] ?? "";
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    set(key, current.slice(0, start) + text + current.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const save = () =>
    start(async () => {
      const res = await saveEmailAction(email.key, savePayload(email, enabled, values));
      if ("error" in res) {
        setErrors(res.errors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success("Saved");
      router.refresh();
    });

  const reset = () =>
    start(async () => {
      const res = await resetEmailAction(email.key);
      setConfirmReset(false);
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      setValues(Object.fromEntries(email.parts.map((p) => [p.key, p.default])));
      toast.success("Back to the default text");
      router.refresh();
    });

  const sendTest = () =>
    start(async () => {
      const res = await sendTestEmailAction(email.key, values);
      if ("error" in res) toast.error(res.error);
      else toast.success(`Test email sent to ${res.to}`);
    });

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="/emails">Emails</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{email.name}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <h1 className="text-2xl font-semibold">{email.name}</h1>
          <p className="mb-6 text-sm text-muted-foreground">Sent when: {email.trigger}. To: {email.recipient}.</p>

          <div className="grid gap-8 lg:grid-cols-2">
            <div className="grid content-start gap-5">
              <div className="flex items-center justify-between rounded-lg border p-3">
                {email.required ? (
                  <div className="flex items-center gap-2 text-sm"><IconLock className="h-4 w-4" />Required. It carries a login code or a security link, so it is always sent.</div>
                ) : (
                  <>
                    <Label htmlFor="enabled" className="text-sm">Send this email</Label>
                    <Switch id="enabled" checked={enabled} onCheckedChange={setEnabled} />
                  </>
                )}
              </div>

              {email.parts.map((p) => {
                const common = {
                  id: `part-${p.key}`,
                  value: values[p.key] ?? "",
                  "aria-invalid": errors[p.key] ? true : undefined,
                  onFocus: () => { lastFocused.current = p.key; },
                  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(p.key, e.target.value),
                };
                return (
                  <div key={p.key} className="grid gap-2">
                    <Label htmlFor={common.id}>{p.label}{p.optional && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
                    {p.kind === "line" ? (
                      <Input {...common} ref={(el) => { fields.current[p.key] = el; }} />
                    ) : (
                      <Textarea {...common} rows={p.kind === "box" ? 3 : 5} ref={(el) => { fields.current[p.key] = el; }} />
                    )}
                    {errors[p.key] && <p className="text-xs text-destructive">{errors[p.key]}</p>}
                  </div>
                );
              })}

              <div className="rounded-lg border p-3">
                <div className="mb-2 text-sm font-medium">Variables</div>
                <p className="mb-3 text-xs text-muted-foreground">Click one to put it where you were typing. A blank line starts a new paragraph. **Two stars** make bold text.</p>
                <ul className="grid gap-2">
                  {email.variables.map((v) => (
                    <li key={v.key} className="flex items-start gap-2 text-xs">
                      <button type="button" onClick={() => insertVariable(v.key)} className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono hover:bg-muted/70">{`{{${v.key}}}`}</button>
                      <span className="text-muted-foreground">{v.description}. Example: <span className="text-foreground">{v.sample.trim()}</span></span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button onClick={save} disabled={pending}>{pending ? "Working..." : "Save"}</Button>
                <Button variant="outline" onClick={sendTest} disabled={pending}>Send test to me</Button>
                <Button variant="outline" onClick={() => setConfirmReset(true)} disabled={pending}>Reset to default</Button>
              </div>
            </div>

            <div className="grid content-start gap-2">
              <div className="text-sm font-medium">Preview <span className="font-normal text-muted-foreground">(with sample data)</span></div>
              <div className="rounded-lg border bg-muted/30 p-3 text-sm"><span className="text-muted-foreground">Subject: </span>{preview?.subject ?? "..."}</div>
              <iframe title="Email preview" sandbox="" srcDoc={preview?.html ?? ""} className="h-[44rem] w-full rounded-lg border bg-white" />
            </div>
          </div>
        </div>
      </div>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset {email.name} to the default text?</AlertDialogTitle>
            <AlertDialogDescription>Your edits to this email are removed. The on and off switch stays as it is.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my edits</AlertDialogCancel>
            <AlertDialogAction onClick={reset}>Reset</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
