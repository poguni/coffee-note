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
