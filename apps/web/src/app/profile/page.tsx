'use client';

import Link from 'next/link';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { ProfileBody } from '@/components/profile/ProfileBody';

export default function ProfilePage() {
  const { session, configured } = useAuthSession();
  const { profile, stats, loading, error } = useCurrentUser();

  if (!configured) {
    return (
      <main className="page">
        <h1 className="t-h1">Profile</h1>
        <p className="t-body" style={{ maxWidth: 420, textAlign: 'center' }}>
          Supabase is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example) to enable profiles.
        </p>
        <Link href="/" className="t-body" style={{ color: 'var(--text-2)' }}>&larr; Home</Link>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="page">
        <h1 className="t-h1">Profile</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>Sign in to see your profile.</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>Sign in</Link>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="page">
        <div className="t-cap" style={{ color: 'var(--text-3)' }}>Loading profile…</div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="page">
        <div className="t-cap" style={{ color: 'var(--red)' }}>{error ?? 'Could not load profile'}</div>
        <Link href="/" className="btn ghost sm" style={{ textDecoration: 'none' }}>&larr; Home</Link>
      </main>
    );
  }

  return (
    <main className="page" style={{ alignItems: 'center' }}>
      <ProfileBody profile={profile} stats={stats} isSelf friendRequestButton={null} />
    </main>
  );
}
