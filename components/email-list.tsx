"use client";

import { useState } from "react";
import Link from "next/link";
import { IconLock, IconPencil } from "@tabler/icons-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { saveEmailAction } from "@/actions/emails/email-actions";
import type { EmailListItem } from "@/lib/email/admin";

export function EmailList({ emails }: { emails: EmailListItem[] }) {
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => Object.fromEntries(emails.map((e) => [e.key, e.enabled])));

  // Optimistic: flip at once, put it back if the server says no.
  const toggle = async (key: string, name: string, on: boolean) => {
    setEnabled((s) => ({ ...s, [key]: on }));
    const res = await saveEmailAction(key, { enabled: on });
    if ("error" in res) {
      setEnabled((s) => ({ ...s, [key]: !on }));
      toast.error(res.error);
    } else {
      toast.success(`${name} switched ${on ? "on" : "off"}`);
    }
  };

  const groups = [...new Set(emails.map((e) => e.group))];

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Sent when</TableHead>
            <TableHead>Recipient</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Edit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => (
            <GroupRows key={group} group={group} rows={emails.filter((e) => e.group === group)} enabled={enabled} toggle={toggle} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function GroupRows({ group, rows, enabled, toggle }: { group: string; rows: EmailListItem[]; enabled: Record<string, boolean>; toggle: (key: string, name: string, on: boolean) => void }) {
  return (
    <>
      <TableRow className="bg-muted/40 hover:bg-muted/40">
        <TableCell colSpan={5} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</TableCell>
      </TableRow>
      {rows.map((e) => (
        <TableRow key={e.key}>
          <TableCell>
            <div className="font-medium">
              {e.name} {e.edited && <Badge variant="secondary" className="ml-1">Edited</Badge>}
            </div>
            <div className="text-xs text-muted-foreground">{e.key}</div>
          </TableCell>
          <TableCell className="max-w-xs whitespace-normal text-sm">{e.trigger}</TableCell>
          <TableCell className="text-sm">{e.recipient}</TableCell>
          <TableCell>
            {e.required ? (
              <Badge variant="outline" className="gap-1"><IconLock className="h-3 w-3" />Required</Badge>
            ) : (
              <Switch checked={enabled[e.key]} onCheckedChange={(on) => toggle(e.key, e.name, on)} aria-label={`Send ${e.name}`} />
            )}
          </TableCell>
          <TableCell className="text-right">
            <Button variant="secondary" size="sm" asChild>
              <Link href={`/emails/${e.key}`} aria-label={`Edit ${e.name}`}><IconPencil className="h-4 w-4" /></Link>
            </Button>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}
