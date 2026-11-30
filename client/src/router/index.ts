import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/Login.vue'
import Dashboard from '../views/Dashboard.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: Login
    },
    {
      path: '/',
      name: 'dashboard',
      component: Dashboard,
      children: [
        {
          path: '',
          name: 'calendar',
          component: () => import('../views/CalendarView.vue')
        },
        {
          path: 'speakers',
          name: 'speakers',
          component: () => import('../views/SpeakersView.vue')
        },
        {
          path: 'themes',
          name: 'themes',
          component: () => import('../views/ThemesView.vue')
        },
        {
          path: 'songs',
          name: 'songs',
          component: () => import('../views/SongsView.vue')
        },
        {
          path: 'export',
          name: 'export',
          component: () => import('../views/ExportView.vue')
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('../views/SettingsView.vue')
        }
      ]
    }
  ]
})

router.beforeEach((to, _from, next) => {
  const isAuthenticated = sessionStorage.getItem('isAuthenticated') === 'true'
  if (to.name !== 'login' && !isAuthenticated) {
    next({ name: 'login' })
  } else {
    next()
  }
})

export default router
