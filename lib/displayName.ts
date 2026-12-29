export const NAME_LIMIT = 20

const adjectives = ['날쌘', '힘찬', '신나는', '멋진', '씩씩한', '재빠른', '유쾌한', '든든한',
  '빛나는', '용감한', '활기찬', '상쾌한', '신중한', '경쾌한', '명랑한', '차분한']
const animals = ['수달', '토끼', '판다', '호랑이', '여우', '치타', '고양이', '펭귄',
  '다람쥐', '사슴', '쿼카', '돌고래', '표범', '고래', '참새', '독수리']

export function displayName(user: { id: string; user_metadata?: Record<string, unknown> }) {
  const nickname = user.user_metadata?.mintonlog_nickname
  if (typeof nickname === 'string' && nickname.trim() && !nickname.includes('@')) {
    return Array.from(nickname.trim()).slice(0, NAME_LIMIT).join('')
  }

  // The random Supabase UUID keeps the default stable across sessions and shared links.
  let seed = 0
  for (const char of user.id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0
  return `${adjectives[seed % 16]} ${animals[(seed >>> 4) % 16]} ${10 + (seed >>> 8) % 90}`
}
