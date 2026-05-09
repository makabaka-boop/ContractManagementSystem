<template>
  <router-view />
</template>

<script setup>
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #app {
  height: 100%;
  font-family: 'Helvetica Neue', Helvetica, 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', '微软雅黑', Arial, sans-serif;
}

.el-table {
  margin-top: 16px;
}

.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}

.search-form {
  padding: 16px;
  background: #f5f7fa;
  border-radius: 4px;
  margin-bottom: 16px;
}

.status-tag {
  &.draft {
    background-color: #909399;
  }
  &.pending {
    background-color: #e6a23c;
  }
  &.approved {
    background-color: #67c23a;
  }
  &.rejected {
    background-color: #f56c6c;
  }
  &.archived {
    background-color: #409eff;
  }
}
</style>
