<template>
  <div class="contracts">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>合同列表</span>
          <el-button type="primary" @click="router.push('/contracts/create')">
            <el-icon><Plus /></el-icon>
            新建合同
          </el-button>
        </div>
      </template>

      <el-form :inline="true" :model="searchForm" class="search-form">
        <el-form-item label="关键词">
          <el-input
            v-model="searchForm.keyword"
            placeholder="合同标题/编号/甲乙双方"
            clearable
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="searchForm.status" placeholder="全部状态" clearable>
            <el-option label="草稿" value="draft" />
            <el-option label="待审批" value="pending" />
            <el-option label="已通过" value="approved" />
            <el-option label="已拒绝" value="rejected" />
            <el-option label="已归档" value="archived" />
          </el-select>
        </el-form-item>
        <el-form-item label="合同类型">
          <el-select v-model="searchForm.type" placeholder="全部类型" clearable>
            <el-option label="采购合同" value="purchase" />
            <el-option label="销售合同" value="sales" />
            <el-option label="服务合同" value="service" />
            <el-option label="合作协议" value="cooperation" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-form-item>
        <el-form-item label="创建日期">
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

      <div class="table-actions">
        <el-checkbox v-model="selectAll" :indeterminate="isIndeterminate" @change="handleSelectAll">全选</el-checkbox>
        <span>已选 {{ selectedIds.length }} 项</span>
        <el-button
          type="primary"
          size="small"
          :disabled="selectedIds.length === 0"
          @click="handleExportSelected"
        >
          <el-icon><Download /></el-icon>
          导出选中
        </el-button>
        <el-button type="success" size="small" @click="handleExportAll">
          <el-icon><Download /></el-icon>
          导出全部
        </el-button>
      </div>

      <el-table
        ref="tableRef"
        :data="contractList"
        v-loading="loading"
        style="width: 100%"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" />
        <el-table-column prop="contract_no" label="合同编号" width="180" />
        <el-table-column prop="title" label="合同标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">
            <el-tag size="small">{{ getTypeLabel(row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="party_a" label="甲方" width="120" show-overflow-tooltip />
        <el-table-column prop="party_b" label="乙方" width="120" show-overflow-tooltip />
        <el-table-column prop="amount" label="金额" width="130">
          <template #default="{ row }">
            {{ row.amount?.toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' }) }}
          </template>
        </el-table-column>
        <el-table-column prop="start_date" label="开始日期" width="110" />
        <el-table-column prop="end_date" label="到期日期" width="110">
          <template #default="{ row }">
            <span :class="{ 'text-danger': isExpiringSoon(row.end_date) }">
              {{ row.end_date }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="creator_name" label="创建人" width="90" />
        <el-table-column prop="created_at" label="创建时间" width="160">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="goToDetail(row.id)">
              详情
            </el-button>
            <el-button
              type="primary"
              link
              size="small"
              v-if="row.status === 'draft' || row.status === 'rejected'"
              @click="goToEdit(row.id)"
            >
              编辑
            </el-button>
            <el-button
              type="warning"
              link
              size="small"
              v-if="row.status === 'draft' || row.status === 'rejected'"
              @click="handleSubmit(row)"
            >
              提交审批
            </el-button>
            <el-button
              type="success"
              link
              size="small"
              v-if="row.status === 'approved' && (userStore.isAdmin || userStore.isManager)"
              @click="handleArchive(row)"
            >
              归档
            </el-button>
            <el-button
              type="danger"
              link
              size="small"
              v-if="row.status === 'draft' || userStore.isAdmin"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="pagination.total"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchContracts"
        @current-change="fetchContracts"
      />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'
import dayjs from 'dayjs'
import { contractApi } from '@/api'
import { useUserStore } from '@/store'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const contractList = ref([])
const selectedIds = ref([])
const selectAll = ref(false)
const isIndeterminate = ref(false)
const tableRef = ref(null)
const dateRange = ref([])

const searchForm = reactive({
  keyword: '',
  status: '',
  type: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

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
  archived: { label: '已归档', type: 'primary' }
}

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

const goToDetail = (id) => {
  router.push(`/contracts/detail/${id}`)
}

const goToEdit = (id) => {
  router.push(`/contracts/edit/${id}`)
}

const handleSelectionChange = (selection) => {
  selectedIds.value = selection.map(item => item.id)
  const totalCount = contractList.value.length
  const selectedCount = selectedIds.value.length
  if (selectedCount === 0) {
    selectAll.value = false
    isIndeterminate.value = false
  } else if (selectedCount === totalCount) {
    selectAll.value = true
    isIndeterminate.value = false
  } else {
    selectAll.value = false
    isIndeterminate.value = true
  }
}

const handleSelectAll = (val) => {
  if (tableRef.value) {
    tableRef.value.toggleAllSelection()
  }
}

const fetchContracts = async () => {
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
    
    const result = await contractApi.getList(params)
    contractList.value = result.data
    pagination.total = result.total
    
    selectedIds.value = []
    selectAll.value = false
    isIndeterminate.value = false
  } catch (error) {
    console.error('获取合同列表失败:', error)
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  pagination.page = 1
  fetchContracts()
}

const handleReset = () => {
  searchForm.keyword = ''
  searchForm.status = ''
  searchForm.type = ''
  dateRange.value = []
  pagination.page = 1
  fetchContracts()
}

const handleSubmit = async (row) => {
  try {
    await ElMessageBox.confirm('确定要提交该合同审批吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await contractApi.submit(row.id)
    ElMessage.success('提交成功')
    fetchContracts()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('提交审批失败:', error)
    }
  }
}

const handleArchive = async (row) => {
  try {
    await ElMessageBox.confirm('确定要归档该合同吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await contractApi.archive(row.id)
    ElMessage.success('归档成功')
    fetchContracts()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('归档失败:', error)
    }
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm('确定要删除该合同吗？此操作不可恢复。', '警告', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    })
    
    await contractApi.delete(row.id)
    ElMessage.success('删除成功')
    fetchContracts()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除失败:', error)
    }
  }
}

const exportToExcel = async (params = {}) => {
  try {
    const data = await contractApi.exportData(params)
    
    const exportData = data.map(item => ({
      '合同编号': item.contract_no || '-',
      '合同标题': item.title || '-',
      '类型': getTypeLabel(item.type),
      '甲方': item.party_a || '-',
      '乙方': item.party_b || '-',
      '金额': item.amount ? item.amount.toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' }) : '-',
      '开始日期': item.start_date || '-',
      '到期日期': item.end_date || '-',
      '状态': getStatusLabel(item.status),
      '创建人': item.creator_name || '-',
      '创建时间': item.created_at ? dayjs(item.created_at).format('YYYY-MM-DD HH:mm') : '-'
    }))
    
    const worksheet = XLSX.utils.json_to_sheet(exportData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, '合同列表')
    
    const colWidths = [
      { wch: 22 }, { wch: 30 }, { wch: 12 }, { wch: 20 },
      { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 12 },
      { wch: 10 }, { wch: 12 }, { wch: 18 }
    ]
    worksheet['!cols'] = colWidths
    
    const fileName = `合同列表_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`
    XLSX.writeFile(workbook, fileName)
    
    ElMessage.success('导出成功')
  } catch (error) {
    console.error('导出失败:', error)
  }
}

const handleExportSelected = () => {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要导出的合同')
    return
  }
  exportToExcel({ ids: selectedIds.value.join(',') })
}

const handleExportAll = () => {
  const params = { ...searchForm }
  if (dateRange.value?.length === 2) {
    params.startDate = dateRange.value[0]
    params.endDate = dateRange.value[1]
  }
  exportToExcel(params)
}

onMounted(() => {
  fetchContracts()
})
</script>

<style scoped>
.contracts {
  padding-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.table-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  font-size: 14px;
}

.text-danger {
  color: #f56c6c;
  font-weight: bold;
}
</style>
