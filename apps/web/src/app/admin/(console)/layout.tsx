import { URGENT_REPORT_CATEGORIES } from '@runlime/shared/community';
import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isSuperAdmin, supabase } = await requireAdmin();
  // Open reports waiting for review (Moderation Policy: within 48 hours, child safety first).
  const { count: openReports } = await supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open').not('target_kind', 'in', '(message,conversation)');
  const { count: urgent } = await supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open').not('target_kind', 'in', '(message,conversation)').in('category', [...URGENT_REPORT_CATEGORIES]);
  // Chat reports (6.27) have their own page; "may involve a minor" and sexual content are urgent.
  const { count: chatReports } = await supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open').in('target_kind', ['message', 'conversation']);
  const { count: chatUrgent } = await supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open').in('target_kind', ['message', 'conversation']).in('category', ['minor_involved', 'chat_sexual_content']);
  const { data: checkinQueue } = await supabase.rpc('admin_checkin_queue', { p_event: null });
  const checkinHelp = (checkinQueue ?? []).length;
  const { data: speedReview } = await supabase.rpc('admin_speed_review_count');
  const speedWaiting = Number(speedReview ?? 0);
  const { data: supportOpen } = await supabase.rpc('admin_support_open_count');
  const supportWaiting = Number(supportOpen ?? 0);
  const { data: feedbackOpen } = await supabase.rpc('admin_feedback_open_count');
  const feedbackWaiting = Number(feedbackOpen ?? 0);
  return (
    <div>
      <nav aria-label="Admin" className="flex flex-wrap gap-x-5 gap-y-2 mb-8 pb-4 border-b border-line">
        <Link href="/admin">Overview</Link>
        <Link href="/admin/organisers">Organisers</Link>
        <Link href="/admin/users">Users</Link>
        <Link href="/admin/events">Events</Link>
        <Link href="/admin/suggestions">Suggestions</Link>
        <Link href="/admin/clubs">Clubs</Link>
        <Link href="/admin/reports" aria-label={openReports ? `Reports, ${openReports} open${urgent ? `, ${urgent} child safety` : ''}` : 'Reports'}>
          Reports
          {openReports ? (
            <span data-testid="open-reports" className={`ml-1 rounded-full px-2 text-sm font-bold text-white ${urgent ? 'bg-danger' : 'bg-forest'}`}>
              {openReports}
            </span>
          ) : null}
        </Link>
        <Link href="/admin/chat-reports" aria-label={chatReports ? `Chat reports, ${chatReports} open${chatUrgent ? `, ${chatUrgent} urgent` : ''}` : 'Chat reports'}>
          Chat reports
          {chatReports ? (
            <span data-testid="open-chat-reports" className={`ml-1 rounded-full px-2 text-sm font-bold text-white ${chatUrgent ? 'bg-danger' : 'bg-forest'}`}>
              {chatReports}
            </span>
          ) : null}
        </Link>
        <Link href="/admin/checkins" aria-label={checkinHelp ? `Check-ins, ${checkinHelp} waiting` : 'Check-ins'}>
          Check-ins
          {checkinHelp ? <span data-testid="checkin-help-count" className="ml-1 rounded-full px-2 text-sm font-bold text-white bg-forest">{checkinHelp}</span> : null}
        </Link>
        <Link href="/admin/speed" aria-label={speedWaiting ? `Speed review, ${speedWaiting} waiting` : 'Speed review'}>
          Speed review
          {speedWaiting ? <span data-testid="speed-review-count" className="ml-1 rounded-full px-2 text-sm font-bold text-white bg-forest">{speedWaiting}</span> : null}
        </Link>
        <Link href="/admin/photos">Photo approval</Link>
        <Link href="/admin/support" aria-label={supportWaiting ? `Support, ${supportWaiting} open` : 'Support'}>
          Support
          {supportWaiting ? <span data-testid="support-count" className="ml-1 rounded-full px-2 text-sm font-bold text-white bg-forest">{supportWaiting}</span> : null}
        </Link>
        <Link href="/admin/feedback" aria-label={feedbackWaiting ? `Feedback, ${feedbackWaiting} open` : 'Feedback'}>
          Feedback
          {feedbackWaiting ? <span data-testid="feedback-count" className="ml-1 rounded-full px-2 text-sm font-bold text-white bg-forest">{feedbackWaiting}</span> : null}
        </Link>
        <Link href="/admin/surveys">Surveys</Link>
        <Link href="/admin/usage">Usage</Link>
        <Link href="/admin/settings">Settings</Link>
        <span className="ml-auto text-sm text-ink-muted">{isSuperAdmin ? 'Super admin' : 'Platform admin'} · MFA verified</span>
      </nav>
      {children}
    </div>
  );
}
