// Keep pagination separate for each ordered query so the first pages can load in parallel.
export async function allRows<T>(read: (from: number, to: number) => PromiseLike<{
  data: T[] | null
  error: unknown
}>) {
  const rows: T[] = []
  const size = 1000
  while (true) {
    const { data, error } = await read(rows.length, rows.length + size - 1)
    if (error) throw error
    if (!data) throw new Error('Missing query result')
    rows.push(...data)
    if (data.length < size) return rows
  }
}
