<template>
  <div class="approvals">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>待审批</span>
        </div>
      </template>

      <el-table
        :data="approvalList"
        v-loading="loading"
        style="width: 100%"
      >
        <el-table-column prop="contract_no" label="合同编号" width="180" />
        <el-table-column prop="contract_title" label="合同标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="amount" label="金额" width="130">
          <template #default="{ row }">
            {{ row.amount?.toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' }) }}
          </template>
        </el-table-column>
        <el-table-column prop="approval_level" label="审批级别" width="100" align="center">
          <template #default="{ row }">
            第 {{ row.approval_level }} 级
          </template>
        </el-table-column>
        <el-table-column prop="creator_name" label="创建人" width="100" />
        <el-table-column prop="created_at" label="提交时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="280" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="goToDetail(row.contract_id)">
              查看合同
            </el-button>
            <el-button type="success" link size="small" @click="handleApprove(row)">
              通过
            </el-button>
            <el-button type="danger" link size="small" @click="handleReject(row)">
              拒绝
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

      <el-empty v-if="!loading && approvalList.length === 0" description="暂无待审批的合同" />
    </el-card>

    <el-dialog
      v-model="approveDialogVisible"
      title="审批通过"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="approveForm" label-width="80px">
        <el-form-item label="审批意见">
          <el-input
            v-model="approveForm.comment"
            type="textarea"
            :rows="4"
            placeholder="请输入审批意见（可选）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="approveDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="submitApprove">
          确认通过
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="rejectDialogVisible"
      title="审批拒绝"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="rejectForm" label-width="80px">
        <el-form-item label="拒绝原因" required>
          <el-input
            v-model="rejectForm.comment"
            type="textarea"
            :rows="4"
            placeholder="请输入拒绝原因"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rejectDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitLoading" @click="submitReject">
          确认拒绝
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { approvalApi } from '@/api'

const router = useRouter()

const loading = ref(false)
const submitLoading = ref(false)
const approvalList = ref([])

const approveDialogVisible = ref(false)
const rejectDialogVisible = ref(false)
const currentApproval = ref(null)

const approveForm = reactive({
  comment: ''
})

const rejectForm = reactive({
  comment: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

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
    const result = await approvalApi.getPending({
      page: pagination.page,
      pageSize: pagination.pageSize
    })
    approvalList.value = result.data || []
    pagination.total = result.total || 0
  } catch (error) {
    console.error('获取待审批列表失败:', error)
  } finally {
    loading.value = false
  }
}

const handleApprove = (row) => {
  currentApproval.value = row
  approveForm.comment = ''
  approveDialogVisible.value = true
}

const handleReject = (row) => {
  currentApproval.value = row
  rejectForm.comment = ''
  rejectDialogVisible.value = true
}

const submitApprove = async () => {
  if (!currentApproval.value) return
  
  submitLoading.value = true
  try {
    await approvalApi.approve(currentApproval.value.id, {
      comment: approveForm.comment
    })
    ElMessage.success('审批通过')
    approveDialogVisible.value = false
    fetchApprovals()
  } catch (error) {
    console.error('审批失败:', error)
  } finally {
    submitLoading.value = false
  }
}

const submitReject = async () => {
  if (!currentApproval.value) return
  if (!rejectForm.comment.trim()) {
    ElMessage.warning('请输入拒绝原因')
    return
  }
  
  submitLoading.value = true
  try {
    await approvalApi.reject(currentApproval.value.id, {
      comment: rejectForm.comment
    })
    ElMessage.success('已拒绝')
    rejectDialogVisible.value = false
    fetchApprovals()
  } catch (error) {
    console.error('拒绝失败:', error)
  } finally {
    submitLoading.value = false
  }
}

onMounted(() => {
  fetchApprovals()
})
</script>

<style scoped>
.approvals {
  padding-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
