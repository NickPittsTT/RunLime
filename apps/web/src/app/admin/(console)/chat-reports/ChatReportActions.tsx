'use client';
import { useActionState } from 'react';
import { Button, Field, Input, Notice, Select, Textarea } from '@/components/ui';
import { closeReportAction, removeMessageAction, suspendAccountAction, suspendChatAction, warnAction } from './actions';

export function RemoveMessageButton({ reportId, messageId }: { reportId: string; messageId: string }) {
  const [state, act, pending] = useActionState(removeMessageAction, {});
  return (
    <form action={act} className="inline">
      <input type="hidden" name="reportId" value={reportId} />
      <input type="hidden" name="messageId" value={messageId} />
      <Button type="submit" variant="danger" disabled={pending} className="text-sm py-1">
        Remove message
      </Button>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}

/** Warn, suspend chat, suspend the account, close the report. */
export function ChatReportActions({ reportId, userId, name }: { reportId: string; userId: string | null; name: string | null }) {
  const [warnState, warn, warning] = useActionState(warnAction, {});
  const [chatState, suspendChat, suspendingChat] = useActionState(suspendChatAction, {});
  const [accState, suspendAccount, suspendingAccount] = useActionState(suspendAccountAction, {});
  const [closeState, close, closing] = useActionState(closeReportAction, {});
  const error = [warnState, chatState, accState, closeState].find((s) => s.error)?.error;
  return (
    <div className="mt-6 grid gap-6">
      {error && <Notice tone="danger">{error}</Notice>}
      {userId ? (
        <>
          <form action={warn} className="grid gap-2 max-w-xl">
            <input type="hidden" name="reportId" value={reportId} />
            <Field label={`Warn ${name ?? 'this person'} (they see this in their notifications)`} htmlFor="warn-message">
              <Textarea id="warn-message" name="message" rows={3} required minLength={10} maxLength={500} defaultValue="Please keep chats respectful. Messages like this break the RunLime community rules." />
            </Field>
            <Button type="submit" variant="secondary" disabled={warning}>
              Send warning
            </Button>
          </form>
          <form action={suspendChat} className="grid gap-2 max-w-xl">
            <input type="hidden" name="reportId" value={reportId} />
            <input type="hidden" name="userId" value={userId} />
            <Field label="Suspend chat (they can still use the rest of RunLime)" htmlFor="suspend-days">
              <Select id="suspend-days" name="days" defaultValue="7">
                <option value="1">1 day</option>
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="0">Until lifted</option>
              </Select>
            </Field>
            <Field label="Reason (kept in the audit log)" htmlFor="suspend-reason">
              <Input id="suspend-reason" name="reason" required minLength={5} maxLength={500} />
            </Field>
            <Button type="submit" variant="danger" disabled={suspendingChat}>
              Suspend chat
            </Button>
          </form>
          <form action={suspendAccount} className="grid gap-2 max-w-xl">
            <input type="hidden" name="reportId" value={reportId} />
            <input type="hidden" name="userId" value={userId} />
            <Field label="Suspend the account (signs them out and blocks sign-in)" htmlFor="account-reason">
              <Input id="account-reason" name="reason" required minLength={5} maxLength={500} placeholder="Reason (kept in the audit log)" />
            </Field>
            <Field label="Type SUSPEND to confirm" htmlFor="account-confirm">
              <Input id="account-confirm" name="confirm" autoComplete="off" />
            </Field>
            <Button type="submit" variant="danger" disabled={suspendingAccount}>
              Suspend account
            </Button>
          </form>
        </>
      ) : (
        <p className="text-sm text-ink-muted">This report doesn&apos;t name one person (a group chat, or the account was deleted). Remove messages above, or close the report.</p>
      )}
      <form action={close} className="flex flex-wrap gap-3 items-end">
        <input type="hidden" name="reportId" value={reportId} />
        <Field label="Note (optional)" htmlFor="close-note">
          <Input id="close-note" name="note" maxLength={500} />
        </Field>
        <Button type="submit" name="status" value="actioned" disabled={closing}>
          Close as handled
        </Button>
        <Button type="submit" name="status" value="dismissed" variant="secondary" disabled={closing}>
          Dismiss
        </Button>
      </form>
    </div>
  );
}
