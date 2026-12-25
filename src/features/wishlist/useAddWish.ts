import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { mapKeys, saveWishlist, type WishSaveResult } from '../map/api'
import { recordKeys } from '../record/api'
import type { CafeChoice } from '../record/types'

const SAVED_MESSAGE = {
  saved: (name: string) => `‘${name}’을(를) 가 보고 싶은 카페에 담았어요.`,
  already: (name: string) => `‘${name}’은(는) 이미 담아 둔 곳이에요.`,
  visited: (name: string) => `‘${name}’은(는) 이미 다녀온 매장이에요. 지도에서 볼 수 있어요.`,
}

function choiceName(choice: CafeChoice): string {
  if (choice.kind === 'existing') return choice.cafe.name
  if (choice.kind === 'place') return choice.place.name
  return choice.name
}

/** 고른 매장을 가 보고 싶은 곳에 담고 결과 문장을 보여 줍니다 (목록·추천 화면이 함께 씀) */
export function useAddWish() {
  const qc = useQueryClient()
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  /** 담지 못했으면 null */
  async function add(choice: CafeChoice): Promise<WishSaveResult | null> {
    setMessage(null)
    const name = choiceName(choice)
    try {
      const result = await saveWishlist(choice)
      setMessage({ text: SAVED_MESSAGE[result](name) })
      await qc.invalidateQueries({ queryKey: mapKeys.places })
      void qc.invalidateQueries({ queryKey: recordKeys.cafes })
      return result
    } catch (e) {
      console.error(e)
      setMessage({ text: '담지 못했어요. 잠시 뒤에 다시 시도해 주세요.', error: true })
      return null
    }
  }

  return { message, setMessage, add }
}
