import { createBrowserRouter } from 'react-router'
import { GuestOnly, RequireAuth } from '../features/auth/guards'
import { LoginPage } from '../features/auth/LoginPage'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage'
import { UpdatePasswordPage } from '../features/auth/UpdatePasswordPage'
import { HomePage } from '../features/home/HomePage'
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
          { path: '/', element: <HomePage /> },
          {
            path: '/settings',
            lazy: () =>
              import('../features/settings/SettingsPage').then((m) => ({
                Component: m.SettingsPage,
              })),
          },
          { path: '/new', element: <PlannedPage title="빠른 기록" milestone="M1" /> },
          { path: '/map', element: <PlannedPage title="한일 지도" milestone="M3" /> },
          { path: '/glossary', element: <PlannedPage title="용어 사전" milestone="M2" /> },
          { path: '/taste', element: <PlannedPage title="내 취향" milestone="M4" /> },
          { path: '/wishlist', element: <PlannedPage title="가 보고 싶은 카페" milestone="M3" /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
