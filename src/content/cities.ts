/**
 * 도시 영문 표기 (킷사텐 패스포트의 노선 표기 "SEOUL · 성수 → 핸드드립"용, 구현 계획 3장 2)
 * 표에 없는 도시는 비워 두고 한글 도시명을 그대로 씁니다.
 */
export const CITY_EN: Record<string, string> = {
  서울: 'SEOUL',
  부산: 'BUSAN',
  대구: 'DAEGU',
  인천: 'INCHEON',
  광주: 'GWANGJU',
  대전: 'DAEJEON',
  울산: 'ULSAN',
  세종: 'SEJONG',
  수원: 'SUWON',
  성남: 'SEONGNAM',
  고양: 'GOYANG',
  용인: 'YONGIN',
  파주: 'PAJU',
  춘천: 'CHUNCHEON',
  강릉: 'GANGNEUNG',
  속초: 'SOKCHO',
  양양: 'YANGYANG',
  청주: 'CHEONGJU',
  천안: 'CHEONAN',
  전주: 'JEONJU',
  군산: 'GUNSAN',
  여수: 'YEOSU',
  목포: 'MOKPO',
  순천: 'SUNCHEON',
  경주: 'GYEONGJU',
  포항: 'POHANG',
  안동: 'ANDONG',
  창원: 'CHANGWON',
  통영: 'TONGYEONG',
  거제: 'GEOJE',
  김해: 'GIMHAE',
  제주: 'JEJU',
  서귀포: 'SEOGWIPO',
}

export function cityEn(city: string | null): string | null {
  return city ? (CITY_EN[city] ?? null) : null
}

/**
 * 일본 도시: 구글 주소 구성 요소의 시 이름(도쿄는 東京都) → [한글 표기, 영문 표기].
 * 표에 없는 도시는 일본어 이름에서 '市'를 뺀 것을 그대로 씁니다.
 */
export const JP_CITIES: Record<string, readonly [string, string]> = {
  東京都: ['도쿄', 'TOKYO'],
  京都市: ['교토', 'KYOTO'],
  大阪市: ['오사카', 'OSAKA'],
  神戸市: ['고베', 'KOBE'],
  奈良市: ['나라', 'NARA'],
  横浜市: ['요코하마', 'YOKOHAMA'],
  鎌倉市: ['가마쿠라', 'KAMAKURA'],
  名古屋市: ['나고야', 'NAGOYA'],
  金沢市: ['가나자와', 'KANAZAWA'],
  福岡市: ['후쿠오카', 'FUKUOKA'],
  北九州市: ['기타큐슈', 'KITAKYUSHU'],
  札幌市: ['삿포로', 'SAPPORO'],
  小樽市: ['오타루', 'OTARU'],
  函館市: ['하코다테', 'HAKODATE'],
  仙台市: ['센다이', 'SENDAI'],
  広島市: ['히로시마', 'HIROSHIMA'],
  岡山市: ['오카야마', 'OKAYAMA'],
  高松市: ['다카마쓰', 'TAKAMATSU'],
  松山市: ['마쓰야마', 'MATSUYAMA'],
  長崎市: ['나가사키', 'NAGASAKI'],
  熊本市: ['구마모토', 'KUMAMOTO'],
  鹿児島市: ['가고시마', 'KAGOSHIMA'],
  別府市: ['벳푸', 'BEPPU'],
  那覇市: ['나하', 'NAHA'],
}
