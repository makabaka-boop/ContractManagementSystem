<template>
  <div class="approval-history">
    <el-card>
      <template #header>
        <span>审批历史</span>
      </template>

      <el-table
        :data="approvalList"
        v-loading="loading"
        style="width: 100%"
      >
        <el-table-column prop="contract_no" label="合同编号" width="180" />
        <el-table-column prop="contract_title" label="合同标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="approval_level" label="审批级别" width="100" align="center">
          <template #default="{ row }">
            第 {{ row.approval_level }} 级
          </template>
        </el-table-column>
        <el-table-column prop="opinion" label="审批意见" width="100">
          <template #default="{ row }">
            <el-tag :type="row.opinion === '同意' ? 'success' : 'danger'" size="small">
              {{ row.opinion || '-' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="comment" label="备注" min-width="200" show-overflow-tooltip>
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
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="goToDetail(row.contract_id)">
              详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50]"
        :total="pagination.total"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchApprovals"
        @current-change="fetchApprovals"
        style="margin-top: 16px"
      />

      <el-empty v-if="!loading && approvalList.length === 0" description="暂无审批历史" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { approvalApi } from '@/api'

const router = useRouter()

const loading = ref(false)
const approvalList = ref([])

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const statusOptions = {
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已拒绝', type: 'danger' },
  cancelled: { label: '已取消', type: 'info' }
}

const getStatusLabel = (status) => statusOptions[status]?.label || status
const getStatusType = (status) => statusOptions[status]?.type || 'info'

const formatDateTime = (datetime) => {
  if (!datetime) return '-'
  return dayjs(datetime).format('YYYY-MM-DD HH:mm')
}

const goToDetail = (id) => {
  router.push(`/contracts/detail/${id}`)
}

const fetchApprovals = async () => {
  loading.value = true
  try {
    const result = await approvalApi.getHistory({
      page: pagination.page,
      pageSize: pagination.pageSize
    })
    approvalList.value = result.data || []
    pagination.total = result.total || 0
  } catch (error) {
    console.error('获取审批历史失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchApprovals()
})
</script>

<style scoped>
.approval-history {
  padding-bottom: 20px;
}
</style>
