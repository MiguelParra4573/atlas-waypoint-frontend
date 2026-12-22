import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { restoreSession } from '../features/auth/authService'
import { queryClient } from './queryClient'
import { routes } from './routes'

export default function App() {
  const [router] = useState(() => createBrowserRouter(routes))

  useEffect(() => {
    void restoreSession()
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
