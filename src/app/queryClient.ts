import { QueryClient } from '@tanstack/react-query'
import { useSessionStore } from '../features/auth/sessionStore'
import { CLAVE_PERFIL } from '../features/perfil/clavePerfil'

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
})

// Al perder la sesión, o si pasa a ser de otra persona (el refresh puede traer el token de quien
// inició sesión después en otra pestaña), no debe quedar nada del usuario anterior en la caché.
useSessionStore.subscribe((estado, previo) => {
  if (previo.status === 'authenticated' && estado.status === 'anonymous') queryClient.clear()
  else if (previo.user && estado.user && previo.user.id !== estado.user.id) {
    // El perfil se quita antes: reiniciarlo pediría el del nuevo usuario bajo la clave del otro.
    queryClient.removeQueries({ queryKey: CLAVE_PERFIL })
    void queryClient.resetQueries()
  }
})
