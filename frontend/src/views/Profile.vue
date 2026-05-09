<template>
  <div class="profile">
    <el-row :gutter="20">
      <el-col :xs="24" :sm="24" :md="8">
        <el-card>
          <template #header>
            <span>个人信息</span>
          </template>
          <div class="user-info">
            <el-avatar :size="80" icon="UserFilled" />
            <h3>{{ userStore.user?.name }}</h3>
            <p class="role">
              <el-tag :type="getRoleTagType(userStore.user?.role)" size="large">
                {{ getRoleLabel(userStore.user?.role) }}
              </el-tag>
            </p>
            <div class="info-item">
              <span class="label">用户名:</span>
              <span>{{ userStore.user?.username }}</span>
            </div>
            <div class="info-item">
              <span class="label">部门:</span>
              <span>{{ userStore.user?.department || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="label">创建时间:</span>
              <span>{{ formatDateTime(userStore.user?.created_at) }}</span>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :xs="24" :sm="24" :md="16">
        <el-card>
          <template #header>
            <span>修改密码</span>
          </template>
          
          <el-form
            ref="formRef"
            :model="passwordForm"
            :rules="passwordRules"
            label-width="100px"
            style="max-width: 500px"
          >
            <el-form-item label="原密码" prop="oldPassword">
              <el-input
                v-model="passwordForm.oldPassword"
                type="password"
                placeholder="请输入原密码"
                show-password
              />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input
                v-model="passwordForm.newPassword"
                type="password"
                placeholder="请输入新密码"
                show-password
              />
            </el-form-item>
            <el-form-item label="确认新密码" prop="confirmPassword">
              <el-input
                v-model="passwordForm.confirmPassword"
                type="password"
                placeholder="请再次输入新密码"
                show-password
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="submitLoading" @click="handleChangePassword">
                修改密码
              </el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card style="margin-top: 20px">
          <template #header>
            <span>最近操作日志</span>
          </template>
          
          <el-table
            :data="recentLogs"
            v-loading="logsLoading"
            style="width: 100%"
            max-height="400"
          >
            <el-table-column prop="action" label="操作类型" width="120">
              <template #default="{ row }">
                <el-tag :type="getActionTagType(row.action)" size="small">
                  {{ getActionLabel(row.action) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="target_type" label="目标类型" width="100">
              <template #default="{ row }">
                {{ getTargetTypeLabel(row.target_type) }}
              </template>
            </el-table-column>
            <el-table-column prop="target_id" label="目标ID" width="80" />
            <el-table-column prop="details" label="详情" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">
                {{ row.details ? formatDetails(row.details) : '-' }}
              </template>
            </el-table-column>
            <el-table-column prop="created_at" label="操作时间" width="180">
              <template #default="{ row }">
                {{ formatDateTime(row.created_at) }}
              </template>
            </el-table-column>
          </el-table>
          
          <el-empty v-if="!logsLoading && recentLogs.length === 0" description="暂无操作日志" />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { authApi, logApi } from '@/api'
import { useUserStore } from '@/store'

const userStore = useUserStore()

const submitLoading = ref(false)
const logsLoading = ref(false)
const formRef = ref(null)
const recentLogs = ref([])

const passwordForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const validateConfirmPassword = (rule, value, callback) => {
  if (value !== passwordForm.newPassword) {
    callback(new Error('两次输入的密码不一致'))
  } else {
    callback()
  }
}

const passwordRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '密码长度不能少于6位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' }
  ]
}

const roleOptions = {
  admin: { label: '管理员', type: 'danger' },
  manager: { label: '经理', type: 'warning' },
  user: { label: '普通用户', type: 'primary' }
}

const actionMap = {
  login: { label: '登录', type: 'primary' },
  create: { label: '创建', type: 'success' },
  update: { label: '更新', type: 'warning' },
  delete: { label: '删除', type: 'danger' },
  submit: { label: '提交', type: 'primary' },
  approve: { label: '审批通过', type: 'success' },
  reject: { label: '审批拒绝', type: 'danger' },
  archive: { label: '归档', type: 'info' },
  export: { label: '导出', type: 'warning' }
}

const targetTypeMap = {
  user: '用户',
  contract: '合同',
  approval: '审批',
  reminder: '提醒',
  flow_setting: '审批流设置',
  attachment: '附件'
}

const getRoleLabel = (role) => roleOptions[role]?.label || role || '-'
const getRoleTagType = (role) => roleOptions[role]?.type || 'info'
const getActionLabel = (action) => actionMap[action]?.label || action || '-'
const getActionTagType = (action) => actionMap[action]?.type || 'info'
const getTargetTypeLabel = (type) => targetTypeMap[type] || type || '-'

const formatDateTime = (datetime) => {
  if (!datetime) return '-'
  return dayjs(datetime).format('YYYY-MM-DD HH:mm:ss')
}

const formatDetails = (details) => {
  try {
    const obj = typeof details === 'string' ? JSON.parse(details) : details
    return JSON.stringify(obj)
  } catch {
    return details
  }
}

const fetchRecentLogs = async () => {
  logsLoading.value = true
  try {
    const result = await logApi.getList({
      user_id: userStore.user?.id,
      page: 1,
      pageSize: 20
    })
    recentLogs.value = result.data || []
  } catch (error) {
    console.error('获取最近日志失败:', error)
  } finally {
    logsLoading.value = false
  }
}

const handleChangePassword = async () => {
  await formRef.value.validate()
  
  submitLoading.value = true
  try {
    await authApi.changePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword
    })
    ElMessage.success('密码修改成功')
    passwordForm.oldPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
  } catch (error) {
    console.error('修改密码失败:', error)
  } finally {
    submitLoading.value = false
  }
}

onMounted(() => {
  fetchRecentLogs()
})
</script>

<style scoped>
.profile {
  padding-bottom: 20px;
}

.user-info {
  text-align: center;
}

.user-info h3 {
  margin: 16px 0 8px;
  font-size: 18px;
}

.user-info .role {
  margin-bottom: 20px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #ebeef5;
}

.info-item:last-child {
  border-bottom: none;
}

.info-item .label {
  color: #909399;
}
</style>
