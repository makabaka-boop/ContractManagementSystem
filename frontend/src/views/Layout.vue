<template>
  <el-container class="layout-container">
    <el-aside width="220px" class="aside">
      <div class="logo">
        <el-icon size="32"><Document /></el-icon>
        <span>合同管理系统</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        router
        background-color="#304156"
        text-color="#bfcbd9"
        active-text-color="#409eff"
      >
        <el-menu-item index="/dashboard">
          <el-icon><HomeFilled /></el-icon>
          <span>工作台</span>
        </el-menu-item>
        <el-sub-menu index="contracts">
          <template #title>
            <el-icon><Document /></el-icon>
            <span>合同管理</span>
          </template>
          <el-menu-item index="/contracts">合同列表</el-menu-item>
          <el-menu-item index="/contracts/create">新建合同</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="approvals">
          <template #title>
            <el-icon><Edit /></el-icon>
            <span>审批管理</span>
          </template>
          <el-menu-item index="/approvals">待审批</el-menu-item>
          <el-menu-item index="/approvals/history">审批历史</el-menu-item>
          <el-menu-item index="/approvals/flow-settings" v-if="userStore.isAdmin">
            审批流设置
          </el-menu-item>
        </el-sub-menu>
        <el-menu-item index="/reminders">
          <el-icon><Bell /></el-icon>
          <span>到期提醒</span>
          <el-badge :value="userStore.unreadReminderCount" :hidden="userStore.unreadReminderCount === 0" class="reminder-badge">
          </el-badge>
        </el-menu-item>
        <el-menu-item index="/logs" v-if="userStore.isAdmin">
          <el-icon><List /></el-icon>
          <span>操作日志</span>
        </el-menu-item>
        <el-menu-item index="/users" v-if="userStore.isAdmin">
          <el-icon><User /></el-icon>
          <span>用户管理</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <div class="header-left">
          <span class="page-title">{{ pageTitle }}</span>
        </div>
        <div class="header-right">
          <el-dropdown @command="handleCommand">
            <span class="user-info">
              <el-icon><User /></el-icon>
              {{ userStore.userName }}
              <el-tag :type="userRoleTagType" size="small" class="role-tag">
                {{ userRoleLabel }}
              </el-tag>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">
                  <el-icon><Setting /></el-icon>
                  个人中心
                </el-dropdown-item>
                <el-dropdown-item command="logout" divided>
                  <el-icon><SwitchButton /></el-icon>
                  退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const activeMenu = computed(() => route.path)

const pageTitle = computed(() => route.meta.title || '')

const userRoleLabel = computed(() => {
  const roleMap = {
    admin: '管理员',
    manager: '经理',
    user: '普通用户'
  }
  return roleMap[userStore.userRole] || '未知'
})

const userRoleTagType = computed(() => {
  const typeMap = {
    admin: 'danger',
    manager: 'warning',
    user: 'primary'
  }
  return typeMap[userStore.userRole] || 'info'
})

const handleCommand = (command) => {
  if (command === 'logout') {
    userStore.logout()
    router.push('/login')
  } else if (command === 'profile') {
    router.push('/profile')
  }
}

const handleVisibilityChange = () => {
  if (document.visibilityState === 'visible' && isTokenExpired(userStore.token)) {
    userStore.clearAuth()
    router.push({ path: '/login', query: { redirect: route.fullPath } })
  }
}

onMounted(() => {
  userStore.fetchUnreadCount()
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<style scoped>
.layout-container {
  height: 100vh;
}

.aside {
  background-color: #304156;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: bold;
  border-bottom: 1px solid #1f2d3d;
}

.logo span {
  margin-left: 8px;
}

.header {
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 21, 41, 0.08);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.header-left .page-title {
  font-size: 18px;
  font-weight: bold;
  color: #303133;
}

.header-right {
  display: flex;
  align-items: center;
}

.user-info {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: #606266;
}

.user-info:hover {
  color: #409eff;
}

.role-tag {
  margin-left: 8px;
}

.reminder-badge {
  margin-left: 8px;
}

.main {
  background: #f0f2f5;
  padding: 20px;
  overflow-y: auto;
}
</style>
