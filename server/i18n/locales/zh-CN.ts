﻿﻿﻿﻿﻿﻿﻿﻿const zhCN = {
  errors: {
    internalError: "服务器内部错误",
    notFound: "资源未找到",
    unauthorized: "未授权",
    forbidden: "禁止访问",
    validationError: "参数校验失败",
    badRequest: "错误请求",
    conflict: "资源冲突",
    rateLimitExceeded: "请求过于频繁",
    payloadTooLarge: "请求体过大",
    malformedJson: "JSON 格式错误",
    databaseError: "数据库错误",
    externalServiceError: "外部服务错误",
    fileUploadError: "文件上传失败",
    uniqueConstraintViolation: "唯一约束冲突",
    foreignKeyConstraintViolation: "外键约束冲突",
    recordNotFound: "记录未找到",
    relatedRecordsExist: "存在关联记录，无法删除",
    databaseOperationFailed: "数据库操作失败",
  },
  responses: {
    success: "操作成功",
    created: "创建成功",
    updated: "更新成功",
    deleted: "删除成功",
    retrieved: "查询成功",
    noData: "暂无数据",
    notificationSent: "通知发送成功",
  },
} as const;

export default zhCN;
