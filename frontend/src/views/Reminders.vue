<template>
  <div class="reminders">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>到期提醒</span>
          <div class="header-actions">
            <el-button
              type="primary"
              size="small"
              :disabled="selectedIds.length === 0"
              @click="handleBatchRead"
            >
              标记已读
            </el-button>
          </div>
        </div>
      </template>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="未读提醒" name="active">
          <el-table
            :data="reminderList"
            v-loading="loading"
            style="width: 100%"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="55" />
            <el-table-column prop="title" label="标题" min-width="200" />
            <el-table-column prop="message" label="消息" min-width="300" show-overflow-tooltip />
            <el-table-column prop="contract_title" label="关联合同" width="180">
              <template #default="{ row }">
                <el-button
                  v-if="row.contract_id"
                  type="primary"
                  link
                  size="small"
                  @click="goToContract(row.contract_id)"
                >
                  {{ row.contract_title || '查看' }}
                </el-button>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column prop="type" label="类型" width="100">
              <template #default="{ row }">
                <el-tag :type="getTypeTagType(row.type)" size="small">
                  {{ getTypeLabel(row.type) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="remind_date" label="提醒日期" width="120" />
            <el-table-column prop="created_at" label="创建时间" width="180">
              <template #default="{ row }">
                {{ formatDateTime(row.created_at) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="handleMarkRead(row)">
                  标记已读
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="已读提醒" name="read">
          <el-table
            :data="reminderList"
            v-loading="loading"
            style="width: 100%"
          >
            <el-table-column prop="title" label="标题" min-width="200" />
            <el-table-column prop="message" label="消息" min-width="300" show-overflow-tooltip />
            <el-table-column prop="contract_title" label="关联合同" width="180">
              <template #default="{ row }">
                <el-button
                  v-if="row.contract_id"
                  type="primary"
                  link
                  size="small"
                  @click="goToContract(row.contract_id)"
                >
                  {{ row.contract_title || '查看' }}
                </el-button>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column prop="type" label="类型" width="100">
              <template #default="{ row }">
                <el-tag :type="getTypeTagType(row.type)" size="small">
                  {{ getTypeLabel(row.type) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="remind_date" label="提醒日期" width="120" />
            <el-table-column prop="read_at" label="阅读时间" width="180">
              <template #default="{ row }">
                {{ formatDateTime(row.read_at) }}
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50]"
        :total="pagination.total"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchReminders"
        @current-change="fetchReminders"
        style="margin-top: 16px"
      />

      <el-empty v-if="!loading && reminderList.length === 0" :description="emptyDescription" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { reminderApi } from '@/api'
import { useUserStore } from '@/store'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const activeTab = ref('active')
const reminderList = ref([])
const selectedIds = ref([])

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const typeOptions = {
  expiration: { label: '到期提醒', type: 'warning' },
  custom: { label: '自定义提醒', type: 'primary' }
}

const getTypeLabel = (type) => typeOptions[type]?.label || type || '-'
const getTypeTagType = (type) => typeOptions[type]?.type || 'info'

const emptyDescription = computed(() => {
  return activeTab.value === 'active' ? '暂无未读提醒' : '暂无已读提醒'
})

const formatDateTime = (datetime) => {
  if (!datetime) return '-'
  return dayjs(datetime).format('YYYY-MM-DD HH:mm')
}

const goToContract = (id) => {
  router.push(`/contracts/detail/${id}`)
}

const handleSelectionChange = (selection) => {
  selectedIds.value = selection.map(item => item.id)
}

const fetchReminders = async () => {
  loading.value = true
  try {
    const result = await reminderApi.getList({
      page: pagination.page,
      pageSize: pagination.pageSize,
      status: activeTab.value === 'active' ? 'active' : 'read'
    })
    reminderList.value = result.data || []
    pagination.total = result.total || 0
  } catch (error) {
    console.error('获取提醒列表失败:', error)
  } finally {
    loading.value = false
  }
}

const handleMarkRead = async (row) => {
  try {
    await reminderApi.markAsRead(row.id)
    ElMessage.success('已标记为已读')
    userStore.fetchUnreadCount()
    fetchReminders()
  } catch (error) {
    console.error('标记已读失败:', error)
  }
}

const handleBatchRead = async () => {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要标记的提醒')
    return
  }
  
  try {
    await reminderApi.batchMarkAsRead(selectedIds.value)
    ElMessage.success(`已标记 ${selectedIds.value.length} 条提醒为已读`)
    selectedIds.value = []
    userStore.fetchUnreadCount()
    fetchReminders()
  } catch (error) {
    console.error('批量标记已读失败:', error)
  }
}

watch(activeTab, () => {
  pagination.page = 1
  selectedIds.value = []
  fetchReminders()
})

onMounted(() => {
  fetchReminders()
})
</script>

<style scoped>
.reminders {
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
</style>
