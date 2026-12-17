import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Pin } from 'lucide-react';
import { getById as getAnnouncementById } from '../../api/announcements.api.js';
import { ANNOUNCEMENT_CATEGORIES } from '../../config/permissions.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { formatDateTime } from '../../utils/formatDate.js';
import { isUpcoming } from '../../utils/announcementMeta.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import AnnouncementBadge from '../../components/public/AnnouncementBadge.jsx';

const AnnouncementDetail = () => {
  const { id } = useParams();

  const fetcher = useCallback(
    ({ signal }) => getAnnouncementById(id, { signal }),
    [id]
  );

  const { data: announcement, loading, error, refetch } = useFetch(fetcher, [id]);

  useDocumentTitle(announcement?.title || 'Announcement');

  if (loading) {
    return (
      <div className="pt-28 pb-16 px-4 sm:px-6 max-w-3xl mx-auto space-y-4">
        <Button to="/announcements" variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to announcements
        </Button>
        <Card>
          <Skeleton lines={6} />
        </Card>
      </div>
    );
  }

  if (error) {
    if (error.status === 400 || error.status === 404) {
      return (
        <div className="pt-28 pb-16 px-4 sm:px-6 max-w-3xl mx-auto space-y-4">
          <Button to="/announcements" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to announcements
          </Button>
          <EmptyState
            title="Announcement not found"
            description="This announcement may have been removed or the link is invalid."
            action={
              <Button to="/announcements" variant="primary" size="sm">
                View all announcements
              </Button>
            }
          />
        </div>
      );
    }

    return (
      <div className="pt-28 pb-16 px-4 sm:px-6 max-w-3xl mx-auto space-y-4">
        <Button to="/announcements" variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to announcements
        </Button>
        <ErrorMessage error={error} onRetry={refetch} />
      </div>
    );
  }

  if (!announcement) {
    return (
      <div className="pt-28 pb-16 px-4 sm:px-6 max-w-3xl mx-auto">
        <EmptyState
          title="Announcement not found"
          description="The requested announcement could not be loaded."
          action={
            <Button to="/announcements" variant="primary" size="sm">
              Back to announcements
            </Button>
          }
        />
      </div>
    );
  }

  const upcoming = isUpcoming(announcement.eventDate);

  return (
    <article className="pt-28 pb-16 px-4 sm:px-6 max-w-3xl mx-auto space-y-5">
      <div>
        <Link
          to="/announcements"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to announcements
        </Link>
      </div>

      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <AnnouncementBadge category={announcement.category} />
            {announcement.isPinned && (
              <Badge variant="primary">
                <Pin className="h-3 w-3" aria-hidden="true" />
                Pinned
              </Badge>
            )}
            {announcement.category === ANNOUNCEMENT_CATEGORIES.PROGRAM &&
              announcement.eventDate && (
                <Badge variant={upcoming ? 'success' : 'neutral'}>
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  {upcoming ? 'Upcoming' : 'Past'} Program:{' '}
                  {formatDateTime(announcement.eventDate)}
                </Badge>
              )}
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          {announcement.title}
        </h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted pb-4 border-b border-border">
          <span>
            Posted by{' '}
            <strong className="text-ink">
              {announcement.author?.name || 'Masjid Admin'}
            </strong>
          </span>
          <span>Published {formatDateTime(announcement.createdAt)}</span>
        </div>

        {/* Plain text only: preserves line breaks without ever parsing HTML */}
        <p className="text-base text-ink leading-relaxed whitespace-pre-wrap break-words">
          {announcement.content}
        </p>
      </Card>
    </article>
  );
};

export default AnnouncementDetail;
