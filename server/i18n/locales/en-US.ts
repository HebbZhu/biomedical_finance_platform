﻿﻿﻿﻿﻿﻿﻿﻿const enUS = {
  errors: {
    internalError: "Internal server error",
    notFound: "Resource not found",
    unauthorized: "Unauthorized",
    forbidden: "Forbidden",
    validationError: "Validation failed",
    badRequest: "Bad request",
    conflict: "Conflict",
    rateLimitExceeded: "Rate limit exceeded",
    payloadTooLarge: "Payload too large",
    malformedJson: "Malformed JSON",
    databaseError: "Database error",
    externalServiceError: "External service error",
    fileUploadError: "File upload error",
    uniqueConstraintViolation: "Unique constraint violation",
    foreignKeyConstraintViolation: "Foreign key constraint violation",
    recordNotFound: "Record not found",
    relatedRecordsExist: "Related records exist, cannot delete",
    databaseOperationFailed: "Database operation failed",
  },
  responses: {
    success: "Operation successful",
    created: "Created successfully",
    updated: "Updated successfully",
    deleted: "Deleted successfully",
    retrieved: "Retrieved successfully",
    noData: "No data available",
    notificationSent: "Notification sent successfully",
  },
} as const;

export default enUS;
