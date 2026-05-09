<template>
  <div class="contract-form">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>{{ isEdit ? '编辑合同' : '新建合同' }}</span>
          <el-button @click="router.back()">
            <el-icon><ArrowLeft /></el-icon>
            返回
          </el-button>
        </div>
      </template>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="120px"
        style="max-width: 800px; margin: 0 auto; padding: 20px;"
      >
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="合同标题" prop="title">
              <el-input v-model="form.title" placeholder="请输入合同标题" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="合同类型" prop="type">
              <el-select v-model="form.type" placeholder="请选择合同类型" style="width: 100%">
                <el-option label="采购合同" value="purchase" />
                <el-option label="销售合同" value="sales" />
                <el-option label="服务合同" value="service" />
                <el-option label="合作协议" value="cooperation" />
                <el-option label="其他" value="other" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="甲方" prop="party_a">
              <el-input v-model="form.party_a" placeholder="请输入甲方名称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="乙方" prop="party_b">
              <el-input v-model="form.party_b" placeholder="请输入乙方名称" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="合同金额" prop="amount">
              <el-input-number
                v-model="form.amount"
                :min="0"
                :precision="2"
                placeholder="请输入合同金额"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="开始日期" prop="start_date">
              <el-date-picker
                v-model="form.start_date"
                type="date"
                placeholder="选择开始日期"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="到期日期" prop="end_date">
              <el-date-picker
                v-model="form.end_date"
                type="date"
                placeholder="选择到期日期"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="合同内容" prop="content">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="10"
            placeholder="请输入合同内容"
          />
        </el-form-item>

        <el-form-item>
          <el-button type="primary" :loading="loading" @click="handleSubmit">
            <el-icon><Check /></el-icon>
            保存
          </el-button>
          <el-button :loading="loading" @click="handleSaveAndSubmit">
            <el-icon><Upload /></el-icon>
            保存并提交审批
          </el-button>
          <el-button @click="handleReset">
            <el-icon><Refresh /></el-icon>
            重置
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { contractApi } from '@/api'

const route = useRoute()
const router = useRouter()

const formRef = ref(null)
const loading = ref(false)

const contractId = computed(() => route.params.id)
const isEdit = computed(() => !!contractId.value)

const form = reactive({
  title: '',
  type: '',
  party_a: '',
  party_b: '',
  amount: 0,
  start_date: '',
  end_date: '',
  content: ''
})

const rules = {
  title: [{ required: true, message: '请输入合同标题', trigger: 'blur' }],
  type: [{ required: true, message: '请选择合同类型', trigger: 'change' }],
  party_a: [{ required: true, message: '请输入甲方名称', trigger: 'blur' }],
  party_b: [{ required: true, message: '请输入乙方名称', trigger: 'blur' }]
}

const fetchContract = async () => {
  if (!isEdit.value) return
  
  try {
    const result = await contractApi.getById(contractId.value)
    const contract = result.contract
    
    Object.assign(form, {
      title: contract.title || '',
      type: contract.type || '',
      party_a: contract.party_a || '',
      party_b: contract.party_b || '',
      amount: contract.amount || 0,
      start_date: contract.start_date || '',
      end_date: contract.end_date || '',
      content: contract.content || ''
    })
  } catch (error) {
    console.error('获取合同详情失败:', error)
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  
  loading.value = true
  try {
    if (isEdit.value) {
      await contractApi.update(contractId.value, form)
      ElMessage.success('更新成功')
    } else {
      await contractApi.create(form)
      ElMessage.success('创建成功')
    }
    router.push('/contracts')
  } catch (error) {
    console.error('保存失败:', error)
  } finally {
    loading.value = false
  }
}

const handleSaveAndSubmit = async () => {
  await formRef.value.validate()
  
  loading.value = true
  try {
    let id = contractId.value
    
    if (isEdit.value) {
      await contractApi.update(id, form)
    } else {
      const result = await contractApi.create(form)
      id = result.id
    }
    
    await contractApi.submit(id)
    ElMessage.success('提交审批成功')
    router.push('/contracts')
  } catch (error) {
    console.error('保存并提交失败:', error)
  } finally {
    loading.value = false
  }
}

const handleReset = () => {
  formRef.value.resetFields()
}

onMounted(() => {
  fetchContract()
})
</script>

<style scoped>
.contract-form {
  padding-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
