import type { Tournament } from '@/types'

export default function ScopeField({
  initial, onChange,
}: {
  initial?: Tournament['scope']
  onChange?: (scope: Tournament['scope']) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-gray-700">대회 구분</legend>
      <div className="grid grid-cols-3 gap-2">
        {(['', '전국', '지역'] as const).map(value => (
          <label key={value} className="cursor-pointer">
            <input type="radio" name="scope" value={value} defaultChecked={value === (initial ?? '')}
              onChange={() => onChange?.(value || null)} className="peer sr-only" />
            <span className="block rounded-lg border border-gray-200 py-2 text-center text-sm text-gray-600 peer-checked:border-violet-500 peer-checked:bg-violet-50 peer-checked:font-semibold peer-checked:text-violet-700 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-400">
              {value || '미지정'}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
