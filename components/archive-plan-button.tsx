"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IconArchive } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { archivePlanAction } from "@/actions/plans/save-plan";

export function ArchivePlanButton({ planId, planName, subscribers }: { planId: string; planName: string; subscribers: number }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const confirm = () =>
    start(async () => {
      const res = await archivePlanAction(planId);
      if ("error" in res) toast.error(res.error);
      else {
        toast.success(`${planName} archived`);
        router.refresh();
      }
      setOpen(false);
    });

  return (
    <>
      <Button variant="destructive" size="sm" onClick={() => setOpen(true)} aria-label={`Archive ${planName}`}>
        <IconArchive className="h-4 w-4" />
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {planName}?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from the pricing page and nobody can subscribe to it.
              {subscribers > 0 ? ` The ${subscribers} current customer(s) keep it until they cancel or change plan.` : ""} You can bring it back by editing it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirm} disabled={pending}>Archive</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
