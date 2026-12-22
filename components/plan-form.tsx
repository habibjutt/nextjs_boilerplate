"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { FEATURES, parseEntitlements, parseOverrides } from "@/lib/entitlements/catalog";
import { savePlanAction } from "@/actions/plans/save-plan";

export interface PlanFormInitial {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isPopular: boolean;
  isActive: boolean;
  isFree: boolean;
  trialDays: number;
  marketingFeatures: string[];
  entitlements: unknown;
  trialEntitlements: unknown;
  monthlyAmount: number | null;
  yearlyAmount: number | null;
}

// One editable cell: boolean features use value "on"/"off" (trial also "" = same as plan);
// limit features use a number string, "" (trial only: same as plan), or unlimited.
type Cell = { value: string; unlimited: boolean };

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const dollars = (cents: number | null) => (cents == null ? "" : (cents / 100).toFixed(2));
const toCents = (s: string) => (s.trim() === "" ? null : Math.round(parseFloat(s) * 100));

function initCells(initial: PlanFormInitial | undefined) {
  const full = parseEntitlements(initial?.entitlements);
  const over = parseOverrides(initial?.trialEntitlements);
  const plan: Record<string, Cell> = {};
  const trial: Record<string, Cell> = {};
  for (const f of FEATURES) {
    const v = full[f.key];
    plan[f.key] = f.kind === "boolean" ? { value: v ? "on" : "off", unlimited: false } : { value: v === null ? "" : String(v ?? 0), unlimited: v === null };
    const t = over[f.key];
    trial[f.key] =
      t === undefined ? { value: "", unlimited: false }
      : f.kind === "boolean" ? { value: t ? "on" : "off", unlimited: false }
      : { value: t === null ? "" : String(t), unlimited: t === null };
  }
  return { plan, trial };
}

export function PlanForm({ initial }: { initial?: PlanFormInitial }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const isFree = initial?.isFree ?? false;
  const cells = initCells(initial);

  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 1));
  const [isPopular, setIsPopular] = useState(initial?.isPopular ?? false);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [trialDays, setTrialDays] = useState(String(initial?.trialDays ?? 0));
  const [monthly, setMonthly] = useState(dollars(initial?.monthlyAmount ?? null));
  const [yearly, setYearly] = useState(dollars(initial?.yearlyAmount ?? null));
  const [bullets, setBullets] = useState((initial?.marketingFeatures ?? []).join("\n"));
  const [planCells, setPlanCells] = useState(cells.plan);
  const [trialCells, setTrialCells] = useState(cells.trial);

  const priceChanged =
    !!initial && (toCents(monthly) !== initial.monthlyAmount || toCents(yearly) !== initial.yearlyAmount);

  const setCell = (which: "plan" | "trial", key: string, patch: Partial<Cell>) =>
    (which === "plan" ? setPlanCells : setTrialCells)((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = toCents(monthly);
    const y = toCents(yearly);
    if (Number.isNaN(m) || Number.isNaN(y)) return toast.error("Enter prices as numbers, for example 19.00");

    const entitlements: Record<string, boolean | number | null> = {};
    const trialEntitlements: Record<string, boolean | number | null> = {};
    for (const f of FEATURES) {
      const p = planCells[f.key];
      entitlements[f.key] = f.kind === "boolean" ? p.value === "on" : p.unlimited ? null : Number(p.value || 0);
      const t = trialCells[f.key];
      if (f.kind === "boolean") {
        if (t.value) trialEntitlements[f.key] = t.value === "on";
      } else if (t.unlimited) trialEntitlements[f.key] = null;
      else if (t.value !== "") trialEntitlements[f.key] = Number(t.value);
    }

    start(async () => {
      const res = await savePlanAction({
        id: initial?.id,
        name,
        slug,
        description: description || null,
        sortOrder: Number(sortOrder),
        isPopular,
        isActive,
        trialDays: Number(trialDays || 0),
        marketingFeatures: bullets.split("\n").map((l) => l.trim()).filter(Boolean),
        entitlements,
        trialEntitlements: Object.keys(trialEntitlements).length ? trialEntitlements : null,
        monthlyAmount: m,
        yearlyAmount: y,
      });
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Plan saved");
      router.push("/plans");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <form onSubmit={submit} className="max-w-4xl px-4 lg:px-6">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="/plans">Plans</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{initial ? `Edit ${initial.name}` : "New plan"}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="mb-1 text-2xl font-semibold">{initial ? `Edit ${initial.name}` : "Create plan"}</h1>
          {isFree && <p className="mb-4 text-sm text-muted-foreground">The Free plan applies to everyone without a paid subscription. It has no price or trial.</p>}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={name} required maxLength={60} onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" value={slug} required disabled={isFree} onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }} />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Input id="description" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>

          {!isFree && (
            <>
              <h2 className="mb-3 mt-8 text-lg font-medium">Pricing (USD)</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-2">
                  <Label htmlFor="monthly">Monthly price</Label>
                  <Input id="monthly" inputMode="decimal" placeholder="19.00" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="yearly">Yearly price</Label>
                  <Input id="yearly" inputMode="decimal" placeholder="190.00" value={yearly} onChange={(e) => setYearly(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="trialDays">Trial days (0 = no trial)</Label>
                  <Input id="trialDays" type="number" min={0} max={730} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Leave a price empty to not offer that interval. Minimum $0.50.</p>
              {priceChanged && (
                <p className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm">
                  Changing a price creates a new Stripe price. Current customers stay on their old price until they change plan.
                </p>
              )}
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="grid gap-2">
                  <Label htmlFor="sortOrder">Sort order (higher = bigger plan)</Label>
                  <Input id="sortOrder" type="number" min={1} max={1000} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 pt-6 text-sm"><Switch checked={isPopular} onCheckedChange={setIsPopular} aria-label="Popular" />Show as popular</label>
                <label className="flex items-center gap-2 pt-6 text-sm"><Switch checked={isActive} onCheckedChange={setIsActive} aria-label="Active" />Active (can be bought)</label>
              </div>
            </>
          )}

          <h2 className="mb-1 mt-8 text-lg font-medium">What this plan unlocks</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {isFree ? "" : "Trial column: leave empty to use the plan value during the trial. "}
            Features come from <code>lib/entitlements/catalog.ts</code>.
          </p>
          <div className="rounded-lg border">
            <div className={`grid ${isFree ? "grid-cols-[1fr_1.2fr]" : "grid-cols-[1fr_1.2fr_1.2fr]"} gap-3 border-b px-3 py-2 text-sm font-medium`}>
              <span>Feature</span><span>Plan</span>{!isFree && <span>During trial</span>}
            </div>
            {FEATURES.map((f) => (
              <div key={f.key} className={`grid ${isFree ? "grid-cols-[1fr_1.2fr]" : "grid-cols-[1fr_1.2fr_1.2fr]"} items-center gap-3 border-b px-3 py-2 last:border-0`}>
                <span className="text-sm">{f.label}<span className="block text-xs text-muted-foreground">{f.key}</span></span>
                {(["plan", ...(isFree ? [] : ["trial"])] as ("plan" | "trial")[]).map((which) => {
                  const cell = (which === "plan" ? planCells : trialCells)[f.key];
                  if (f.kind === "boolean") {
                    return (
                      <select key={which} aria-label={`${f.label} ${which}`} className="h-9 rounded-md border bg-background px-2 text-sm" value={cell.value} onChange={(e) => setCell(which, f.key, { value: e.target.value })}>
                        {which === "trial" && <option value="">Same as plan</option>}
                        <option value="on">On</option>
                        <option value="off">Off</option>
                      </select>
                    );
                  }
                  return (
                    <div key={which} className="flex items-center gap-2">
                      <Input aria-label={`${f.label} ${which} limit`} type="number" min={0} className="h-9 w-24" disabled={cell.unlimited} placeholder={which === "trial" ? "Same" : "0"} value={cell.value} onChange={(e) => setCell(which, f.key, { value: e.target.value })} />
                      <label className="flex items-center gap-1 text-xs"><Checkbox checked={cell.unlimited} onCheckedChange={(c) => setCell(which, f.key, { unlimited: c === true })} aria-label={`${f.label} ${which} unlimited`} />Unlimited</label>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <h2 className="mb-1 mt-8 text-lg font-medium">Pricing page bullets</h2>
          <p className="mb-2 text-xs text-muted-foreground">One line per bullet. This is only text shown to visitors. It does not unlock anything.</p>
          <Textarea aria-label="Pricing page bullets" rows={5} value={bullets} onChange={(e) => setBullets(e.target.value)} />

          <div className="mt-8 flex gap-2">
            <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save plan"}</Button>
            <Button type="button" variant="outline" onClick={() => router.push("/plans")}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
