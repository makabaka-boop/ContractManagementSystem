import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/store'

function isTokenExpired(tokenStr) {
  if (!tokenStr) return true
  try {
    const payload = JSON.parse(atob(tokenStr.split('.')[1]))
    return payload.exp * 1000 < Date.now()
  } catch {
    return true
  }
}

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { title: '登录' }
  },
  {
    path: '/',
    component: () => import('@/views/Layout.vue'),
    redirect: '/dashboard',
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: '工作台' }
      },
      {
        path: 'contracts',
        name: 'Contracts',
        component: () => import('@/views/Contracts.vue'),
        meta: { title: '合同管理' }
      },
      {
        path: 'contracts/create',
        name: 'ContractCreate',
        component: () => import('@/views/ContractForm.vue'),
        meta: { title: '新建合同' }
      },
      {
        path: 'contracts/edit/:id',
        name: 'ContractEdit',
        component: () => import('@/views/ContractForm.vue'),
        meta: { title: '编辑合同' }
      },
      {
        path: 'contracts/detail/:id',
        name: 'ContractDetail',
        component: () => import('@/views/ContractDetail.vue'),
        meta: { title: '合同详情' }
      },
      {
        path: 'approvals',
        name: 'Approvals',
        component: () => import('@/views/Approvals.vue'),
        meta: { title: '审批管理' }
      },
      {
        path: 'approvals/history',
        name: 'ApprovalHistory',
        component: () => import('@/views/ApprovalHistory.vue'),
        meta: { title: '审批历史' }
      },
      {
        path: 'approvals/flow-settings',
        name: 'FlowSettings',
        component: () => import('@/views/FlowSettings.vue'),
        meta: { title: '审批流设置', requiresAdmin: true }
      },
      {
        path: 'reminders',
        name: 'Reminders',
        component: () => import('@/views/Reminders.vue'),
        meta: { title: '到期提醒' }
      },
      {
        path: 'logs',
        name: 'Logs',
        component: () => import('@/views/Logs.vue'),
        meta: { title: '操作日志', requiresAdmin: true }
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('@/views/Users.vue'),
        meta: { title: '用户管理', requiresAdmin: true }
      },
      {
        path: 'profile',
        name: 'Profile',
        component: () => import('@/views/Profile.vue'),
        meta: { title: '个人中心' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - 合同管理系统` : '合同管理系统'
  
  const userStore = useUserStore()
  const tokenStr = userStore.token
  const expired = isTokenExpired(tokenStr)

  if (expired && tokenStr) {
    userStore.clearAuth()
  }

  if (to.meta.requiresAuth && (!userStore.isLoggedIn || expired)) {
    next({ name: 'Login', query: { redirect: to.fullPath } })
    return
  }
  
  if (to.meta.requiresAdmin && !userStore.isAdmin) {
    next({ name: 'Dashboard' })
    return
  }
  
  if (to.name === 'Login' && userStore.isLoggedIn && !expired) {
    next({ name: 'Dashboard' })
    return
  }
  
  next()
})

export default router
