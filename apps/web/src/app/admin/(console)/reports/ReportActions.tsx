'use client';
import { useActionState } from 'react';
import { Button, Notice } from '@/components/ui';
import { removeCommentAction, removePhotoAction, removeSharedPhotoAction, resolveReportAction, setPhotoHiddenAction } from './actions';

/** Actions for one open report. "Remove photo" appears for photo reports while the reported photo is still shown. */
type Content = { kind: 'photo'; photo_id: string; hidden: boolean } | { kind: 'comment'; comment_id: string };

export function ReportActions({ reportId, userId, canRemovePhoto, content }: { reportId: string; userId: string | null; canRemovePhoto: boolean; content: Content | null }) {
  const [removeState, remove, removing] = useActionState(removePhotoAction, {});
  const [sharedState, removeShared, removingShared] = useActionState(removeSharedPhotoAction, {});
  const [commentState, removeComment, removingComment] = useActionState(removeCommentAction, {});
  const [hiddenState, setHidden, settingHidden] = useActionState(setPhotoHiddenAction, {});
  const [resolveState, resolve, resolving] = useActionState(resolveReportAction, {});
  const state = [removeState, sharedState, commentState, hiddenState].find((s) => s.error || s.ok) ?? resolveState;
  return (
    <div className="mt-3">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <div className="flex flex-wrap gap-3 items-end">
        {canRemovePhoto && userId && (
          <form action={remove}>
            <input type="hidden" name="reportId" value={reportId} />
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="note" value="Photo removed: breaks the photo rules" />
            <Button type="submit" variant="danger" disabled={removing}>
              Remove photo
            </Button>
          </form>
        )}
        {content?.kind === 'photo' && (
          <>
            <form action={removeShared}>
              <input type="hidden" name="reportId" value={reportId} />
              <input type="hidden" name="photoId" value={content.photo_id} />
              <input type="hidden" name="note" value="Photo removed: breaks the photo rules" />
              <Button type="submit" variant="danger" disabled={removingShared}>
                Remove photo
              </Button>
            </form>
            <form action={setHidden}>
              <input type="hidden" name="reportId" value={reportId} />
              <input type="hidden" name="photoId" value={content.photo_id} />
              <input type="hidden" name="hidden" value={content.hidden ? 'false' : 'true'} />
              <Button type="submit" variant="secondary" disabled={settingHidden}>
                {content.hidden ? 'Show again' : 'Hide photo'}
              </Button>
            </form>
            {content.hidden && (
              <form action={setHidden}>
                <input type="hidden" name="reportId" value={reportId} />
                <input type="hidden" name="photoId" value={content.photo_id} />
                <input type="hidden" name="hidden" value="true" />
                <Button type="submit" variant="secondary" disabled={settingHidden}>
                  Keep hidden
                </Button>
              </form>
            )}
          </>
        )}
        {content?.kind === 'comment' && (
          <form action={removeComment}>
            <input type="hidden" name="reportId" value={reportId} />
            <input type="hidden" name="commentId" value={content.comment_id} />
            <input type="hidden" name="note" value="Comment removed: breaks the community rules" />
            <Button type="submit" variant="danger" disabled={removingComment}>
              Remove comment
            </Button>
          </form>
        )}
        <form action={resolve} className="flex flex-wrap gap-3 items-end">
          <input type="hidden" name="reportId" value={reportId} />
          <label className="block">
            <span className="text-sm font-semibold">Note (kept in the history)</span>
            <input name="note" maxLength={500} className="block border border-line rounded-lg px-3 py-2 min-h-11" />
          </label>
          <Button type="submit" name="status" value="actioned" variant="secondary" disabled={resolving}>
            Mark as handled
          </Button>
          <Button type="submit" name="status" value="dismissed" variant="secondary" disabled={resolving}>
            Dismiss
          </Button>
        </form>
      </div>
    </div>
  );
}
