import { QueryClient } from '@tanstack/react-query'
import { useSessionStore } from '../features/auth/sessionStore'

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
})

// Al perder la sesión no debe quedar nada del usuario anterior en la caché.
useSessionStore.subscribe((estado, previo) => {
  if (previo.status === 'authenticated' && estado.status === 'anonymous') queryClient.clear()
})
