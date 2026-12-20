import type { ReactNode } from 'react'
import { HeroIllustration } from '../../components/Illustration/HeroIllustration'
import { Logo } from '../../components/Logo/Logo'
import styles from './auth.module.css'

/** 로그인·재설정 화면의 공통 틀: 테마 로고와 대표 그림 아래에 입력 카드를 둡니다. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.screen}>
      <div className={styles.brand}>
        <Logo />
        <div className={styles.art}>
          <HeroIllustration />
        </div>
      </div>
      <section className={styles.card} aria-labelledby="auth-title">
        <h1 id="auth-title" className={styles.title}>
          {title}
        </h1>
        {children}
      </section>
    </main>
  )
}
