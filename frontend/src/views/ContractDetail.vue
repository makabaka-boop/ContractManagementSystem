<template>
  <div class="contract-detail">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>合同详情</span>
          <div class="header-actions">
            <el-button @click="router.back()">
              <el-icon><ArrowLeft /></el-icon>
              返回
            </el-button>
            <el-button
              type="primary"
              v-if="contract.status === 'draft' || contract.status === 'rejected'"
              @click="goToEdit"
            >
              <el-icon><Edit /></el-icon>
              编辑
            </el-button>
            <el-button
              type="warning"
              v-if="contract.status === 'draft' || contract.status === 'rejected'"
              @click="handleSubmit"
            >
              <el-icon><Upload /></el-icon>
              提交审批
            </el-button>
          </div>
        </div>
      </template>

      <el-descriptions :column="2" border>
        <el-descriptions-item label="合同编号">{{ contract.contract_no || '-' }}</el-descriptions-item>
        <el-descriptions-item label="合同标题" :span="1">
          {{ contract.title || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="合同类型">
          <el-tag>{{ getTypeLabel(contract.type) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="当前状态">
          <el-tag :type="getStatusType(contract.status)">
            {{ getStatusLabel(contract.status) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="甲方">{{ contract.party_a || '-' }}</el-descriptions-item>
        <el-descriptions-item label="乙方">{{ contract.party_b || '-' }}</el-descriptions-item>
        <el-descriptions-item label="合同金额">
          {{ contract.amount?.toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' }) || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="当前审批级别">
          {{ contract.current_approval_level || '无' }}
        </el-descriptions-item>
        <el-descriptions-item label="开始日期">{{ contract.start_date || '-' }}</el-descriptions-item>
        <el-descriptions-item label="到期日期">
          <span :class="{ 'text-danger': isExpiringSoon(contract.end_date) }">
            {{ contract.end_date || '-' }}
          </span>
        </el-descriptions-item>
        <el-descriptions-item label="创建人">{{ contract.creator_name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">
          {{ formatDateTime(contract.created_at) }}
        </el-descriptions-item>
      </el-descriptions>

      <el-divider content-position="left">合同内容</el-divider>
      <div class="content-box">
        <pre>{{ contract.content || '暂无内容' }}</pre>
      </div>
    </el-card>

    <el-card style="margin-top: 20px" v-if="approvals.length > 0">
      <template #header>
        <span>审批流程视图</span>
      </template>
      
      <div class="approval-flow">
        <div class="flow-steps">
          <div
            v-for="(approval, index) in groupedApprovals"
            :key="index"
            class="flow-step"
          >
            <div class="step-content">
              <div class="step-icon" :class="getStepClass(approval.status)">
                <el-icon v-if="approval.status === 'approved'"><Check /></el-icon>
                <el-icon v-else-if="approval.status === 'rejected'"><Close /></el-icon>
                <el-icon v-else-if="approval.status === 'cancelled'"><CircleClose /></el-icon>
                <el-icon v-else><Clock /></el-icon>
              </div>
              <div class="step-info">
                <div class="step-title">
                  第 {{ approval.level }} 级审批
                </div>
                <div class="step-approver">
                  审批人: {{ approval.approvers.map(a => a.approver_name).join('、') }}
                </div>
                <div class="step-status">
                  <el-tag :type="getStatusType(approval.status)" size="small">
                    {{ getStatusLabel(approval.status) }}
                  </el-tag>
                </div>
              </div>
            </div>
            <div class="step-connector" v-if="index < groupedApprovals.length - 1">
              <el-icon :class="getConnectorClass(approval.status)"><ArrowRight /></el-icon>
            </div>
          </div>
        </div>
      </div>

      <el-table :data="approvals" style="margin-top: 20px">
        <el-table-column prop="approval_level" label="审批级别" width="100" align="center" />
        <el-table-column prop="approver_name" label="审批人" width="120" />
        <el-table-column prop="opinion" label="审批意见" width="100">
          <template #default="{ row }">
            <el-tag :type="row.opinion === '同意' ? 'success' : 'danger'" size="small">
              {{ row.opinion || '-' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="comment" label="审批备注" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.comment || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="approved_at" label="审批时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.approved_at) }}
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card style="margin-top: 20px" v-if="versions.length > 0">
      <template #header>
        <span>版本历史</span>
      </template>
      <el-table :data="versions">
        <el-table-column prop="version" label="版本号" width="100" />
        <el-table-column prop="title" label="标题" min-width="200" />
        <el-table-column prop="creator_name" label="创建人" width="100" />
        <el-table-column prop="created_at" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="showVersionDetail(row)">
              查看
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="versionDialogVisible" title="版本详情" width="600px">
      <el-descriptions :column="1" border v-if="currentVersion">
        <el-descriptions-item label="版本号">
          {{ currentVersion.version }}
        </el-descriptions-item>
        <el-descriptions-item label="标题">
          {{ currentVersion.title }}
        </el-descriptions-item>
        <el-descriptions-item label="创建人">
          {{ currentVersion.creator_name }}
        </el-descriptions-item>
        <el-descriptions-item label="创建时间">
          {{ formatDateTime(currentVersion.created_at) }}
        </el-descriptions-item>
      </el-descriptions>
      <el-divider content-position="left">版本内容</el-divider>
      <div class="version-content" v-if="currentVersion">
        <pre>{{ currentVersion.content || '暂无内容' }}</pre>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { contractApi } from '@/api'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const contract = ref({})
const approvals = ref([])
const versions = ref([])
const attachments = ref([])

const versionDialogVisible = ref(false)
const currentVersion = ref(null)

const typeOptions = {
  purchase: '采购合同',
  sales: '销售合同',
  service: '服务合同',
  cooperation: '合作协议',
  other: '其他'
}

const statusOptions = {
  draft: { label: '草稿', type: 'info' },
  pending: { label: '待审批', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已拒绝', type: 'danger' },
  archived: { label: '已归档', type: 'primary' },
  cancelled: { label: '已取消', type: 'info' }
}

const groupedApprovals = computed(() => {
  const groups = {}
  approvals.value.forEach(a => {
    if (!groups[a.approval_level]) {
      groups[a.approval_level] = {
        level: a.approval_level,
        approvers: [],
        status: 'pending'
      }
    }
    groups[a.approval_level].approvers.push(a)
  })
  
  const result = Object.values(groups).sort((a, b) => a.level - b.level)
  
  result.forEach(group => {
    const hasRejected = group.approvers.some(a => a.status === 'rejected')
    const allApproved = group.approvers.every(a => a.status === 'approved')
    const hasPending = group.approvers.some(a => a.status === 'pending')
    const hasCancelled = group.approvers.some(a => a.status === 'cancelled')
    
    if (hasRejected) {
      group.status = 'rejected'
    } else if (hasCancelled) {
      group.status = 'cancelled'
    } else if (allApproved) {
      group.status = 'approved'
    } else if (hasPending) {
      group.status = 'pending'
    }
  })
  
  return result
})

const getTypeLabel = (type) => typeOptions[type] || type || '-'
const getStatusLabel = (status) => statusOptions[status]?.label || status
const getStatusType = (status) => statusOptions[status]?.type || 'info'

const formatDateTime = (datetime) => {
  if (!datetime) return '-'
  return dayjs(datetime).format('YYYY-MM-DD HH:mm')
}

const isExpiringSoon = (endDate) => {
  if (!endDate) return false
  const days = dayjs(endDate).diff(dayjs(), 'day')
  return days >= 0 && days <= 30
}

const getStepClass = (status) => {
  if (status === 'approved') return 'approved'
  if (status === 'rejected') return 'rejected'
  if (status === 'cancelled') return 'cancelled'
  return 'pending'
}

const getConnectorClass = (status) => {
  if (status === 'approved') return 'approved'
  if (status === 'rejected') return 'rejected'
  if (status === 'cancelled') return 'cancelled'
  return 'pending'
}

const goToEdit = () => {
  router.push(`/contracts/edit/${route.params.id}`)
}

const showVersionDetail = (version) => {
  currentVersion.value = version
  versionDialogVisible.value = true
}

const fetchContractDetail = async () => {
  loading.value = true
  try {
    const result = await contractApi.getById(route.params.id)
    contract.value = result.contract || {}
    approvals.value = result.approvals || []
    versions.value = result.versions || []
    attachments.value = result.attachments || []
  } catch (error) {
    console.error('获取合同详情失败:', error)
  } finally {
    loading.value = false
  }
}

const handleSubmit = async () => {
  try {
    await ElMessageBox.confirm('确定要提交该合同审批吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await contractApi.submit(route.params.id)
    ElMessage.success('提交成功')
    fetchContractDetail()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('提交审批失败:', error)
    }
  }
}

onMounted(() => {
  fetchContractDetail()
})
</script>

<style scoped>
.contract-detail {
  padding-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-actions {
  display: flex;
  gap: 8px;
}

.content-box {
  background: #f5f7fa;
  padding: 16px;
  border-radius: 4px;
  white-space: pre-wrap;
  word-break: break-word;
}

.content-box pre {
  margin: 0;
  font-family: inherit;
  white-space: pre-wrap;
}

.text-danger {
  color: #f56c6c;
  font-weight: bold;
}

.approval-flow {
  padding: 20px;
  background: #f5f7fa;
  border-radius: 4px;
  overflow-x: auto;
}

.flow-steps {
  display: flex;
  align-items: center;
  min-width: max-content;
}

.flow-step {
  display: flex;
  align-items: center;
}

.step-content {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.step-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e4e7ed;
  color: #909399;
  font-size: 20px;
  flex-shrink: 0;
}

.step-icon.approved {
  background: #67c23a;
  color: #fff;
}

.step-icon.rejected {
  background: #f56c6c;
  color: #fff;
}

.step-icon.cancelled {
  background: #909399;
  color: #fff;
}

.step-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.step-title {
  font-weight: bold;
  color: #303133;
}

.step-approver {
  font-size: 13px;
  color: #606266;
}

.step-connector {
  padding: 0 20px;
  font-size: 24px;
  color: #dcdfe6;
}

.step-connector .approved {
  color: #67c23a;
}

.step-connector .rejected {
  color: #f56c6c;
}

.step-connector .cancelled {
  color: #909399;
}

.version-content {
  background: #f5f7fa;
  padding: 16px;
  border-radius: 4px;
}

.version-content pre {
  margin: 0;
  white-space: pre-wrap;
}
</style>
