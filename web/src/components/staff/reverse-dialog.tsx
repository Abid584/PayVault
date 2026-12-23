"use client";

import { useState } from "react";
import { FieldError } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/shared/submit-button";
import { useReverseTransaction } from "@/hooks/use-staff";
import { reversalReasonSchema } from "@/lib/validation";
import type { Id } from "@/types/database";
import type { TransactionHistoryView } from "@/types/views";

export function ReverseDialog({ txnId, onDone }: { txnId: Id; onDone: (reversal: TransactionHistoryView) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const reverse = useReverseTransaction();

  const submit = () => {
    const parsed = reversalReasonSchema.safeParse(reason);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setError(undefined);
    reverse.mutate(
      { txn_id: txnId, reason: parsed.data },
      {
        onSuccess: (result) => {
          setOpen(false);
          setReason("");
          onDone(result);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="destructive">Reverse transaction</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reverse transaction #{txnId}</DialogTitle>
          <DialogDescription>The original stays unchanged. An opposite transaction is posted.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="reversal-reason">Reason</Label>
          <Textarea id="reversal-reason" value={reason} maxLength={120} aria-invalid={!!error}
            onChange={(e) => setReason(e.target.value)} />
          {error && <FieldError>{error}</FieldError>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <SubmitButton type="button" variant="destructive" pending={reverse.isPending} onClick={submit}>Post reversal</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
