<template>
  <div class="logs">
    <el-card>
      <template #header>
        <span>操作日志</span>
      </template>

      <el-form :inline="true" :model="searchForm" class="search-form">
        <el-form-item label="操作类型">
          <el-select v-model="searchForm.action" placeholder="全部类型" clearable>
            <el-option
              v-for="action in actionOptions"
              :key="action.value"
              :label="action.label"
              :value="action.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="目标类型">
          <el-select v-model="searchForm.target_type" placeholder="全部类型" clearable>
            <el-option
              v-for="type in targetTypeOptions"
              :key="type.value"
              :label="type.label"
              :value="type.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="操作时间">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">
            <el-icon><Search /></el-icon>
            搜索
          </el-button>
          <el-button @click="handleReset">
            <el-icon><Refresh /></el-icon>
            重置
          </el-button>
        </el-form-item>
      </el-form>

      <el-table
        :data="logList"
        v-loading="loading"
        style="width: 100%"
      >
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="user_name" label="操作用户" width="120" />
        <el-table-column prop="action" label="操作类型" width="100">
          <template #default="{ row }">
            <el-tag :type="getActionTagType(row.action)" size="small">
              {{ getActionLabel(row.action) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="target_type" label="目标类型" width="100">
          <template #default="{ row }">
            <el-tag size="small">
              {{ getTargetTypeLabel(row.target_type) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="target_id" label="目标ID" width="100" />
        <el-table-column prop="details" label="详情" min-width="300" show-overflow-tooltip>
          <template #default="{ row }">
            <div v-if="row.details">
              <el-button type="primary" link size="small" @click="showDetail(row)">
                查看详情
              </el-button>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column prop="ip_address" label="IP地址" width="140" />
        <el-table-column prop="created_at" label="操作时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="pagination.total"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchLogs"
        @current-change="fetchLogs"
        style="margin-top: 16px"
      />

      <el-empty v-if="!loading && logList.length === 0" description="暂无操作日志" />
    </el-card>

    <el-dialog
      v-model="detailDialogVisible"
      title="日志详情"
      width="600px"
    >
      <el-descriptions :column="1" border v-if="currentLog">
        <el-descriptions-item label="日志ID">
          {{ currentLog.id }}
        </el-descriptions-item>
        <el-descriptions-item label="操作用户">
          {{ currentLog.user_name || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="操作类型">
          <el-tag :type="getActionTagType(currentLog.action)">
            {{ getActionLabel(currentLog.action) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="目标类型">
          {{ getTargetTypeLabel(currentLog.target_type) }}
        </el-descriptions-item>
        <el-descriptions-item label="目标ID">
          {{ currentLog.target_id || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="IP地址">
          {{ currentLog.ip_address || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="操作时间">
          {{ formatDateTime(currentLog.created_at) }}
        </el-descriptions-item>
      </el-descriptions>
      <el-divider content-position="left">详细信息</el-divider>
      <div class="detail-content" v-if="currentLog">
        <pre>{{ currentLog.details ? JSON.stringify(parseDetails(currentLog.details), null, 2) : '无' }}</pre>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import dayjs from 'dayjs'
import { logApi } from '@/api'

const loading = ref(false)
const logList = ref([])
const actionOptions = ref([])
const targetTypeOptions = ref([])

const searchForm = reactive({
  action: '',
  target_type: ''
})
const dateRange = ref([])

const detailDialogVisible = ref(false)
const currentLog = ref(null)

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const actionMap = {
  login: { label: '登录', type: 'primary' },
  create: { label: '创建', type: 'success' },
  update: { label: '更新', type: 'warning' },
  delete: { label: '删除', type: 'danger' },
  submit: { label: '提交', type: 'primary' },
  approve: { label: '审批通过', type: 'success' },
  reject: { label: '审批拒绝', type: 'danger' },
  archive: { label: '归档', type: 'info' },
  read: { label: '读取', type: 'info' },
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

const getActionLabel = (action) => actionMap[action]?.label || action || '-'
const getActionTagType = (action) => actionMap[action]?.type || 'info'
const getTargetTypeLabel = (type) => targetTypeMap[type] || type || '-'

const formatDateTime = (datetime) => {
  if (!datetime) return '-'
  return dayjs(datetime).format('YYYY-MM-DD HH:mm:ss')
}

const parseDetails = (details) => {
  try {
    return typeof details === 'string' ? JSON.parse(details) : details
  } catch {
    return details
  }
}

const showDetail = (row) => {
  currentLog.value = row
  detailDialogVisible.value = true
}

const fetchOptions = async () => {
  try {
    const [actions, targetTypes] = await Promise.all([
      logApi.getActions(),
      logApi.getTargetTypes()
    ])
    actionOptions.value = actions || []
    targetTypeOptions.value = targetTypes || []
  } catch (error) {
    console.error('获取选项失败:', error)
  }
}

const fetchLogs = async () => {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      ...searchForm
    }
    if (dateRange.value?.length === 2) {
      params.startDate = dateRange.value[0]
      params.endDate = dateRange.value[1]
    }
    
    const result = await logApi.getList(params)
    logList.value = result.data || []
    pagination.total = result.total || 0
  } catch (error) {
    console.error('获取日志列表失败:', error)
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  pagination.page = 1
  fetchLogs()
}

const handleReset = () => {
  searchForm.action = ''
  searchForm.target_type = ''
  dateRange.value = []
  pagination.page = 1
  fetchLogs()
}

onMounted(() => {
  fetchOptions()
  fetchLogs()
})
</script>

<style scoped>
.logs {
  padding-bottom: 20px;
}

.detail-content {
  background: #f5f7fa;
  padding: 16px;
  border-radius: 4px;
  max-height: 400px;
  overflow-y: auto;
}

.detail-content pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
