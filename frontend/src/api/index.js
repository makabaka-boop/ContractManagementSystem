import axios from 'axios'
import { ElMessage } from 'element-plus'
import router from '@/router'
import { useUserStore } from '@/store'

let isRedirecting = false

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  (response) => {
    return response.data
  },
  (error) => {
    if (error.response) {
      const status = error.response.status
      const errorMsg = error.response.data?.error || ''
      
      const isTokenError = status === 401 || 
        (status === 403 && (errorMsg.includes('令牌') || errorMsg.includes('token') || errorMsg.includes('过期')))
      
      if (isTokenError) {
        if (isRedirecting) {
          return Promise.reject(error)
        }
        isRedirecting = true
        try {
          const userStore = useUserStore()
          userStore.logout()
        } catch (e) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
        }
        ElMessage.error('登录已过期，请重新登录')
        if (router.currentRoute.value.name !== 'Login') {
          const redirect = router.currentRoute.value.fullPath
          router.replace({ name: 'Login', query: redirect !== '/' ? { redirect } : undefined }).then(() => {
            isRedirecting = false
          }).catch(() => {
            isRedirecting = false
          })
        } else {
          isRedirecting = false
        }
        return Promise.reject(error)
      }
      
      switch (status) {
        case 403:
          ElMessage.error('权限不足')
          break
        case 404:
          ElMessage.error('请求的资源不存在')
          break
        case 500:
          ElMessage.error(errorMsg || '服务器内部错误')
          break
        default:
          ElMessage.error(errorMsg || '请求失败')
      }
    } else {
      ElMessage.error('网络连接失败')
    }
    return Promise.reject(error)
  }
)

export const authApi = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data)
}

export const userApi = {
  getList: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  getApprovers: () => api.get('/users/list/approvers')
}

export const contractApi = {
  getList: (params) => api.get('/contracts', { params }),
  getById: (id) => api.get(`/contracts/${id}`),
  create: (data) => api.post('/contracts', data),
  update: (id, data) => api.put(`/contracts/${id}`, data),
  delete: (id) => api.delete(`/contracts/${id}`),
  submit: (id) => api.post(`/contracts/${id}/submit`),
  archive: (id) => api.post(`/contracts/${id}/archive`),
  exportData: (params) => api.get('/contracts/export/data', { params })
}

export const approvalApi = {
  getPending: (params) => api.get('/approvals/pending', { params }),
  getHistory: (params) => api.get('/approvals/history', { params }),
  approve: (id, data) => api.post(`/approvals/${id}/approve`, data),
  reject: (id, data) => api.post(`/approvals/${id}/reject`, data),
  getFlowSettings: () => api.get('/approvals/flow/settings'),
  createFlowSetting: (data) => api.post('/approvals/flow/settings', data),
  deleteFlowSetting: (id) => api.delete(`/approvals/flow/settings/${id}`)
}

export const reminderApi = {
  getList: (params) => api.get('/reminders', { params }),
  getUnreadCount: () => api.get('/reminders/unread-count'),
  getExpiringSoon: () => api.get('/reminders/expiring-soon'),
  markAsRead: (id) => api.post(`/reminders/${id}/read`),
  batchMarkAsRead: (ids) => api.post('/reminders/batch-read', { ids }),
  create: (data) => api.post('/reminders/create', data),
  delete: (id) => api.delete(`/reminders/${id}`)
}

export const logApi = {
  getList: (params) => api.get('/logs', { params }),
  getById: (id) => api.get(`/logs/${id}`),
  getActions: () => api.get('/logs/actions'),
  getTargetTypes: () => api.get('/logs/target-types')
}

export const statsApi = {
  getStats: () => api.get('/stats')
}

export default api
