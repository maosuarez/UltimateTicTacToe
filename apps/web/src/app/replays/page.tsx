import { redirect } from 'next/navigation';

/** Saved replays are the cards of History; old links and bookmarks still arrive here. */
export default function ReplaysPage(): never {
  redirect('/history');
}
