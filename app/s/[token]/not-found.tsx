export default function UnavailableShare() {
  return (
    <main className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="text-xl font-bold text-heading">공유 링크를 열 수 없어요</h1>
      <p className="mt-3 break-keep text-sm leading-relaxed text-secondary">
        만료되었거나 유효하지 않은 링크예요. 공유한 분에게 새 링크를 요청해 주세요.
        새 링크는 생성 후 24시간 동안 사용할 수 있어요.
      </p>
    </main>
  )
}
