<template>
  <div class="flow-settings">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>审批流设置</span>
          <el-button type="primary" @click="showAddDialog">
            <el-icon><Plus /></el-icon>
            添加规则
          </el-button>
        </div>
      </template>

      <el-table :data="flowList" v-loading="loading" style="width: 100%">
        <el-table-column prop="contract_type" label="合同类型" width="120">
          <template #default="{ row }">
            <el-tag>{{ getTypeLabel(row.contract_type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="level" label="审批级别" width="100" align="center">
          <template #default="{ row }">
            第 {{ row.level }} 级
          </template>
        </el-table-column>
        <el-table-column prop="approver_role" label="审批角色" width="100">
          <template #default="{ row }">
            <el-tag :type="getRoleTagType(row.approver_role)">
              {{ getRoleLabel(row.approver_role) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="min_amount" label="金额范围" width="200">
          <template #default="{ row }">
            {{ formatAmount(row.min_amount) }} - {{ row.max_amount ? formatAmount(row.max_amount) : '无上限' }}
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button type="danger" link size="small" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && flowList.length === 0" description="暂无审批流设置" />
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
      >
        <el-form-item label="合同类型" prop="contract_type">
          <el-select v-model="form.contract_type" placeholder="请选择合同类型" style="width: 100%">
            <el-option label="全部类型" value="default" />
            <el-option label="采购合同" value="purchase" />
            <el-option label="销售合同" value="sales" />
            <el-option label="服务合同" value="service" />
            <el-option label="合作协议" value="cooperation" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-form-item>
        <el-form-item label="审批级别" prop="level">
          <el-input-number
            v-model="form.level"
            :min="1"
            :max="10"
            placeholder="请输入审批级别"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="审批角色" prop="approver_role">
          <el-select v-model="form.approver_role" placeholder="请选择审批角色" style="width: 100%">
            <el-option label="经理" value="manager" />
            <el-option label="管理员" value="admin" />
          </el-select>
        </el-form-item>
        <el-form-item label="最小金额">
          <el-input-number
            v-model="form.min_amount"
            :min="0"
            :precision="2"
            placeholder="请输入最小金额"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="最大金额">
          <el-input-number
            v-model="form.max_amount"
            :min="0"
            :precision="2"
            placeholder="不填则无上限"
            style="width: 100%"
          >
            <template #default>
              <span v-if="form.max_amount === null" style="color: #c0c4cc;">无上限</span>
            </template>
          </el-input-number>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">
          确定
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { approvalApi } from '@/api'

const loading = ref(false)
const submitLoading = ref(false)
const flowList = ref([])

const dialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref(null)

const dialogTitle = computed(() => isEdit.value ? '编辑规则' : '添加规则')

const form = reactive({
  contract_type: 'default',
  level: 1,
  approver_role: 'manager',
  min_amount: 0,
  max_amount: null
})

const rules = {
  contract_type: [{ required: true, message: '请选择合同类型', trigger: 'change' }],
  level: [{ required: true, message: '请输入审批级别', trigger: 'blur' }],
  approver_role: [{ required: true, message: '请选择审批角色', trigger: 'change' }]
}

const typeOptions = {
  default: '全部类型',
  purchase: '采购合同',
  sales: '销售合同',
  service: '服务合同',
  cooperation: '合作协议',
  other: '其他'
}

const roleOptions = {
  manager: { label: '经理', type: 'warning' },
  admin: { label: '管理员', type: 'danger' }
}

const getTypeLabel = (type) => typeOptions[type] || type
const getRoleLabel = (role) => roleOptions[role]?.label || role
const getRoleTagType = (role) => roleOptions[role]?.type || 'info'

const formatAmount = (amount) => {
  if (amount === null || amount === undefined) return '0'
  return amount.toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' })
}

const formatDateTime = (datetime) => {
  if (!datetime) return '-'
  return dayjs(datetime).format('YYYY-MM-DD HH:mm')
}

const fetchFlowSettings = async () => {
  loading.value = true
  try {
    const result = await approvalApi.getFlowSettings()
    flowList.value = result || []
  } catch (error) {
    console.error('获取审批流设置失败:', error)
  } finally {
    loading.value = false
  }
}

const showAddDialog = () => {
  isEdit.value = false
  Object.assign(form, {
    contract_type: 'default',
    level: 1,
    approver_role: 'manager',
    min_amount: 0,
    max_amount: null
  })
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  
  submitLoading.value = true
  try {
    await approvalApi.createFlowSetting(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    fetchFlowSettings()
  } catch (error) {
    console.error('保存失败:', error)
  } finally {
    submitLoading.value = false
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm('确定要删除该审批流规则吗？', '警告', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await approvalApi.deleteFlowSetting(row.id)
    ElMessage.success('删除成功')
    fetchFlowSettings()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除失败:', error)
    }
  }
}

onMounted(() => {
  fetchFlowSettings()
})
</script>

<style scoped>
.flow-settings {
  padding-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
