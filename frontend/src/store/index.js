import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi, reminderApi } from '@/api'

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem('token') || '')
  const user = ref(JSON.parse(localStorage.getItem('user') || 'null'))
  const unreadReminderCount = ref(0)

  const isLoggedIn = computed(() => !!token.value)
  const isAdmin = computed(() => user.value?.role === 'admin')
  const isManager = computed(() => user.value?.role === 'manager' || user.value?.role === 'admin')
  const userRole = computed(() => user.value?.role || '')
  const userName = computed(() => user.value?.name || '')

  async function login(credentials) {
    const result = await authApi.login(credentials)
    token.value = result.token
    user.value = result.user
    localStorage.setItem('token', result.token)
    localStorage.setItem('user', JSON.stringify(result.user))
    await fetchUnreadCount()
    return result
  }

  function clearAuth() {
    token.value = ''
    user.value = null
    unreadReminderCount.value = 0
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  async function logout() {
    clearAuth()
  }

  async function fetchUnreadCount() {
    try {
      const result = await reminderApi.getUnreadCount()
      unreadReminderCount.value = result.count
    } catch (error) {
      console.error('获取未读提醒数失败:', error)
    }
  }

  function updateUser(userData) {
    user.value = userData
    localStorage.setItem('user', JSON.stringify(userData))
  }

  return {
    token,
    user,
    unreadReminderCount,
    isLoggedIn,
    isAdmin,
    isManager,
    userRole,
    userName,
    login,
    logout,
    clearAuth,
    fetchUnreadCount,
    updateUser
  }
})

export const useContractStore = defineStore('contract', () => {
  const contractList = ref([])
  const total = ref(0)
  const currentPage = ref(1)
  const pageSize = ref(10)
  const loading = ref(false)
  const searchParams = ref({})

  function setSearchParams(params) {
    searchParams.value = params
  }

  return {
    contractList,
    total,
    currentPage,
    pageSize,
    loading,
    searchParams,
    setSearchParams
  }
})
