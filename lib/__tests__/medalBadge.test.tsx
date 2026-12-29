import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import MedalBadge from '@/components/MedalBadge'

it.each(['예탈', '예선탈락'])('%s 결과명을 유지하면서 새싹 배지를 표시한다', placement => {
  const { getByLabelText } = render(<MedalBadge placement={placement} />)
  expect(getByLabelText(placement)).toHaveTextContent('🌱')
})

it.each(['본선탈락', '본탈', '미입상'])('%s 결과명을 유지하면서 잎사귀 배지를 표시한다', placement => {
  const { getByLabelText } = render(<MedalBadge placement={placement} />)
  expect(getByLabelText(placement)).toHaveTextContent('🌿')
})
