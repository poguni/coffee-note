/** 글자 폭을 재는 함수 (캔버스의 measureText) */
type Measure = (text: string) => number

/**
 * 카드 글을 폭에 맞춰 줄로 나눕니다. 띄어쓰기에서 나누고, 한 단어가 폭보다 길면 글자에서 나눕니다.
 * maxLines를 넘으면 마지막 줄 끝을 …로 줄입니다.
 */
export function wrapLines(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: Measure,
): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word
    if (measure(joined) <= maxWidth) {
      line = joined
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const ch of word) {
      if (line && measure(line + ch) > maxWidth) {
        lines.push(line)
        line = ''
      }
      line += ch
    }
  }
  if (line) lines.push(line)
  if (lines.length <= maxLines) return lines
  const last = [...lines[maxLines - 1]]
  while (last.length > 0 && measure(`${last.join('')}…`) > maxWidth) last.pop()
  return [...lines.slice(0, maxLines - 1), `${last.join('').trimEnd()}…`]
}
