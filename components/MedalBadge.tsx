// components/MedalBadge.tsx
interface Props {
  placement: string
}

function getStyle(placement: string): { bg: string; content: string } {
  if (placement === '1위' || placement === '우승') {
    return { bg: 'bg-gold-panel', content: '🥇' }
  }
  if (placement === '2위' || placement === '준우승') {
    return { bg: 'bg-soft', content: '🥈' }
  }
  if (placement === '3위' || placement === '공동3위') {
    return { bg: 'bg-bronze-panel', content: '🥉' }
  }
  if (placement === '예선탈락' || placement === '예탈') {
    return { bg: 'bg-success-panel', content: '🌱' }
  }
  if (placement === '본선탈락' || placement === '본탈' || placement === '미입상') {
    return { bg: 'bg-success-panel', content: '🌿' }
  }
  return { bg: 'bg-accent-badge', content: placement }
}

export default function MedalBadge({ placement }: Props) {
  const { bg, content } = getStyle(placement)
  const isEmoji = /\p{Emoji}/u.test(content)

  return (
    <div
      aria-label={placement}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg} ${
        isEmoji ? 'text-xl' : 'text-xs font-bold text-accent-strong'
      }`}
    >
      {content}
    </div>
  )
}
