<template>
  <div class="dashboard">
    <el-row :gutter="20" class="stats-row">
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
              <el-icon size="30"><Document /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.totalContracts }}</div>
              <div class="stat-label">合同总数</div>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
              <el-icon size="30"><Edit /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.pendingApprovals }}</div>
              <div class="stat-label">待审批</div>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
              <el-icon size="30"><Bell /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.expiredSoon }}</div>
              <div class="stat-label">即将到期</div>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);">
              <el-icon size="30"><Folder /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.totalArchives }}</div>
              <div class="stat-label">已归档</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="content-row">
      <el-col :span="16">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>即将到期的合同</span>
              <el-button type="primary" link @click="router.push('/reminders')">
                查看更多
              </el-button>
            </div>
          </template>
          <el-table :data="expiringContracts" v-loading="loading" style="width: 100%">
            <el-table-column prop="contract_no" label="合同编号" width="180" />
            <el-table-column prop="title" label="合同标题" min-width="200" />
            <el-table-column prop="party_a" label="甲方" width="150" />
            <el-table-column prop="party_b" label="乙方" width="150" />
            <el-table-column prop="amount" label="金额" width="120">
              <template #default="{ row }">
                {{ row.amount?.toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' }) }}
              </template>
            </el-table-column>
            <el-table-column prop="end_date" label="到期日期" width="120" />
            <el-table-column label="剩余天数" width="100" align="center">
              <template #default="{ row }">
                <el-tag :type="getDaysTagType(row.days_remaining)">
                  {{ Math.round(row.days_remaining) }} 天
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="goToDetail(row.id)">
                  详情
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!loading && expiringContracts.length === 0" description="暂无即将到期的合同" />
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>快捷操作</span>
            </div>
          </template>
          <div class="quick-actions">
            <el-button type="primary" size="large" @click="router.push('/contracts/create')">
              <el-icon><Plus /></el-icon>
              新建合同
            </el-button>
            <el-button type="success" size="large" @click="router.push('/approvals')">
              <el-icon><Edit /></el-icon>
              审批管理
            </el-button>
            <el-button type="warning" size="large" @click="router.push('/contracts')">
              <el-icon><Search /></el-icon>
              合同检索
            </el-button>
            <el-button type="info" size="large" @click="router.push('/reminders')">
              <el-icon><Bell /></el-icon>
              到期提醒
            </el-button>
          </div>
        </el-card>

        <el-card style="margin-top: 20px">
          <template #header>
            <div class="card-header">
              <span>合同状态说明</span>
            </div>
          </template>
          <div class="status-info">
            <div class="status-item">
              <el-tag type="info">草稿</el-tag>
              <span>合同已创建，尚未提交审批</span>
            </div>
            <div class="status-item">
              <el-tag type="warning">待审批</el-tag>
              <span>合同已提交，等待审批处理</span>
            </div>
            <div class="status-item">
              <el-tag type="success">已通过</el-tag>
              <span>合同审批通过，已生效</span>
            </div>
            <div class="status-item">
              <el-tag type="danger">已拒绝</el-tag>
              <span>合同审批被拒绝，请修改后重新提交</span>
            </div>
            <div class="status-item">
              <el-tag type="primary">已归档</el-tag>
              <span>合同执行完毕，已归档保存</span>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { statsApi, reminderApi } from '@/api'

const router = useRouter()

const loading = ref(false)
const stats = reactive({
  totalContracts: 0,
  pendingApprovals: 0,
  expiredSoon: 0,
  totalArchives: 0
})
const expiringContracts = ref([])

const getDaysTagType = (days) => {
  if (days <= 7) return 'danger'
  if (days <= 30) return 'warning'
  return 'success'
}

const goToDetail = (id) => {
  router.push(`/contracts/detail/${id}`)
}

const fetchStats = async () => {
  try {
    const result = await statsApi.getStats()
    Object.assign(stats, result)
  } catch (error) {
    console.error('获取统计数据失败:', error)
  }
}

const fetchExpiringContracts = async () => {
  loading.value = true
  try {
    const result = await reminderApi.getExpiringSoon()
    expiringContracts.value = result
  } catch (error) {
    console.error('获取即将到期合同失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchStats()
  fetchExpiringContracts()
})
</script>

<style scoped>
.dashboard {
  padding-bottom: 20px;
}

.stats-row {
  margin-bottom: 20px;
}

.stat-card {
  cursor: default;
  transition: all 0.3s;
}

.stat-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.stat-content {
  display: flex;
  align-items: center;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.stat-info {
  margin-left: 16px;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #303133;
}

.stat-label {
  font-size: 14px;
  color: #909399;
  margin-top: 4px;
}

.content-row {
  margin-top: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.quick-actions .el-button {
  width: 100%;
  justify-content: center;
}

.status-info {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-item span {
  font-size: 13px;
  color: #606266;
}
</style>
