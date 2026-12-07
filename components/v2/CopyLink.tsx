'use client'

import { useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Copy01Icon, Tick01Icon } from '@hugeicons/core-free-icons'

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  }
}

export default function CopyLink({
  text,
  label = 'Copy link',
  className = 'u-btn u-btn-amber u-btn-sm',
}: {
  text: string
  label?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }
      }}
    >
      <HugeiconsIcon icon={copied ? Tick01Icon : Copy01Icon} size={15} strokeWidth={2} />
      {copied ? 'Copied' : label}
    </button>
  )
}
