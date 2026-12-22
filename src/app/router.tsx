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
import { PlannedPage } from './PlannedPage'

// 화면 주소 (구현 계획 4.3)
// 아직 만들지 않은 화면은 어느 단계에서 만드는지 알려 주는 안내로 둡니다 (각 단계에서 실제 화면으로 바뀜)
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
  // 로그인한 사용자만
  {
    element: <RequireAuth />,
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
          // 용어 사전 (구현 계획 2-9): 모바일은 /glossary/:id에서 상세만, 데스크톱은 목록 옆에 상세
          ...['/glossary', '/glossary/:id'].map((path) => ({
            path,
            lazy: () =>
              import('../features/glossary/GlossaryPage').then((m) => ({
                Component: m.GlossaryPage,
              })),
          })),
          { path: '/taste', element: <PlannedPage title="내 취향" milestone="M4" /> },
          {
            // 가 보고 싶은 카페 (구현 계획 3-6)
            path: '/wishlist',
            lazy: () =>
              import('../features/wishlist/WishlistPage').then((m) => ({
                Component: m.WishlistPage,
              })),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
