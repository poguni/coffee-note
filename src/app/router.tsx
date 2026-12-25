import { createBrowserRouter } from 'react-router'
import { GuestOnly, RequireAuth } from '../features/auth/guards'
import { LoginPage } from '../features/auth/LoginPage'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage'
import { UpdatePasswordPage } from '../features/auth/UpdatePasswordPage'
import { DrinkPage } from '../features/drink/DrinkPage'
import { HomePage } from '../features/home/HomePage'
import { EditRecordDialog, NewRecordDialog } from '../features/record/RecordDialogs'
import { AppLayout } from './layouts/AppLayout'
import { NotFoundPage } from './NotFoundPage'
import { RouteError } from './RouteError'

// 화면 주소 (구현 계획 4.3)
export const routes = [
  // 로그인 전 화면: 로그인되면 원래 가려던 화면으로 이동
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  // 재설정 메일 링크로 들어와 새 비밀번호를 정하는 화면 (링크가 로그인 정보를 만들어 줌)
  { path: '/update-password', element: <UpdatePasswordPage /> },
  // 용어 사전 (구현 계획 2-9): 정적 내용이라 로그인 없이도 엽니다.
  // 로그인 토큰이 만료된 채 비행기 모드로 열어도 볼 수 있게 (구현 계획 5-1)
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    HydrateFallback: () => null,
    children: [
      // 용어 사전 (구현 계획 2-9): 모바일은 /glossary/:id에서 상세만, 데스크톱은 목록 옆에 상세
      ...['/glossary', '/glossary/:id'].map((path) => ({
        path,
        lazy: () =>
          import('../features/glossary/GlossaryPage').then((m) => ({
            Component: m.GlossaryPage,
          })),
      })),
    ],
  },
  // 로그인한 사용자만
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    HydrateFallback: () => null,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: '/',
            element: <HomePage />,
            // 빠른 기록: 홈 위에 대화상자로 (모바일 전체 화면, 데스크톱 모달)
            children: [{ path: 'new', element: <NewRecordDialog /> }],
          },
          {
            path: '/drinks/:id',
            element: <DrinkPage />,
            children: [{ path: 'edit', element: <EditRecordDialog /> }],
          },
          {
            // 자세한 기록 (구현 계획 2-4): 방문 하나와 그 방문의 여러 잔
            path: '/visits/:id/edit',
            lazy: () =>
              import('../features/visit/VisitEditPage').then((m) => ({
                Component: m.VisitEditPage,
              })),
          },
          {
            path: '/settings',
            lazy: () =>
              import('../features/settings/SettingsPage').then((m) => ({
                Component: m.SettingsPage,
              })),
          },
          {
            // 한일 지도 (구현 계획 3-4): /map?tab=kr|jp|all
            path: '/map',
            lazy: () => import('../features/map/MapPage').then((m) => ({ Component: m.MapPage })),
          },
          {
            // 전체 기록 (구현 계획 4-1·4-2): 검색·필터는 주소에 남김
            path: '/records',
            lazy: () =>
              import('../features/records/RecordsPage').then((m) => ({ Component: m.RecordsPage })),
          },
          {
            // 매장 상세 (구현 계획 4-3)
            path: '/cafes/:id',
            lazy: () =>
              import('../features/cafe/CafePage').then((m) => ({ Component: m.CafePage })),
          },
          {
            // 원두 상세 (구현 계획 6-2)
            path: '/beans/:id',
            lazy: () =>
              import('../features/bean/BeanPage').then((m) => ({ Component: m.BeanPage })),
          },
          {
            // 내 취향 1차 (구현 계획 4-5)
            path: '/taste',
            lazy: () =>
              import('../features/taste/TastePage').then((m) => ({ Component: m.TastePage })),
          },
          {
            // 연말 결산 (구현 계획 8-1): /taste/recap?year=2026
            path: '/taste/recap',
            lazy: () =>
              import('../features/taste/RecapPage').then((m) => ({ Component: m.RecapPage })),
          },
          {
            // 수집 배지 (구현 계획 9-4)
            path: '/taste/badges',
            lazy: () =>
              import('../features/taste/BadgesPage').then((m) => ({ Component: m.BadgesPage })),
          },
          {
            // 산 원두 모아 보기 (구현 계획 9-5)
            path: '/purchases',
            lazy: () =>
              import('../features/purchase/PurchasesPage').then((m) => ({
                Component: m.PurchasesPage,
              })),
          },
          {
            // 가 보고 싶은 카페 (구현 계획 3-6)
            path: '/wishlist',
            lazy: () =>
              import('../features/wishlist/WishlistPage').then((m) => ({
                Component: m.WishlistPage,
              })),
          },
          {
            // 카페 추천받기 (구현 계획 M9)
            path: '/wishlist/recommend',
            lazy: () =>
              import('../features/recommend/RecommendPage').then((m) => ({
                Component: m.RecommendPage,
              })),
          },
          {
            // 지역 컬렉션 (구현 계획 9-6)
            path: '/collections',
            lazy: () =>
              import('../features/collection/CollectionsPage').then((m) => ({
                Component: m.CollectionsPage,
              })),
          },
          {
            path: '/collections/:id',
            lazy: () =>
              import('../features/collection/CollectionPage').then((m) => ({
                Component: m.CollectionPage,
              })),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
