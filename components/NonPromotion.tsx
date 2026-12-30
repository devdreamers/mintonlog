export function NonPromotionField({ initial = false, onChange }: {
  initial?: boolean
  onChange?: (checked: boolean) => void
}) {
  return (
    <label className="flex w-fit cursor-pointer items-center gap-2 py-1 text-sm font-medium text-body">
      <input type="checkbox" name="non_promotion" defaultChecked={initial}
        onChange={e => onChange?.(e.target.checked)} className="size-4 accent-violet-600" />
      미승급 대회
    </label>
  )
}

export function NonPromotionBadge() {
  return (
    <span className="shrink-0 rounded bg-soft px-1.5 py-0.5 text-[11px] font-semibold text-secondary">
      미승급
    </span>
  )
}
