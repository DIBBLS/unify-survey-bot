'use client'

import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { Logout01Icon } from '@hugeicons/core-free-icons'
import { createClient } from '@/lib/supabase'

export default function SignOutButton() {
  const router = useRouter()
  return (
    <button
      type="button"
      className="u-list-row"
      style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', font: 'inherit', textAlign: 'left' }}
      onClick={async () => {
        try {
          await createClient().auth.signOut()
        } finally {
          router.push('/login')
        }
      }}
    >
      <span className="u-type-icon" style={{ background: 'var(--u-surface2)', color: 'var(--u-black)', width: 34, height: 34, borderRadius: 10 }}>
        <HugeiconsIcon icon={Logout01Icon} size={16} />
      </span>
      <span style={{ fontWeight: 600, fontSize: 15 }}>Sign out</span>
    </button>
  )
}
