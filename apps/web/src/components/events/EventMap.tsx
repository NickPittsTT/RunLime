'use client';
import 'maplibre-gl/dist/maplibre-gl.css'; // here, not in MapView: see the note there
import { courseInfo } from '@runlime/shared/events';
import dynamic from 'next/dynamic';

const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => <div className="h-72 rounded-lg border border-line bg-surface" />,
});

export function EventMap({ lat, lng, route, name }: { lat: number; lng: number; route: [number, number][] | null; name: string }) {
  // 6.20: the course (e.g. an admin-uploaded GPX) with its length, start and finish.
  const course = courseInfo(route);
  const pins = [
    { id: 'start', lat, lng, label: course?.loop ? 'Start and finish' : 'Start' },
    ...(course?.finish ? [{ id: 'finish', ...course.finish, label: 'Finish' }] : []),
  ];
  return (
    <figure className="my-6">
      <MapView label={`Map of the start${route ? ' and route' : ''} for ${name}`} pins={pins} route={route} height={300} />
      <figcaption className="text-sm text-ink-muted mt-1">
        {course ? `Course on the map: ${course.km.toFixed(2)} km${course.loop ? ' (loop)' : ''}. ` : 'Start point. '}
        <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`} target="_blank" rel="noopener noreferrer">
          Directions
        </a>
      </figcaption>
    </figure>
  );
}
