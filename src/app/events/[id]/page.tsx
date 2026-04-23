import { EventRoom } from "./EventRoom";

export default function EventPage({ params }: { params: { id: string } }) {
  return <EventRoom id={params.id} />;
}
