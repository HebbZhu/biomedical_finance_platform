import { Response, Request } from "express";
import { getLanguageFromRequest, t } from "../i18n";

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
    details?: any;
  };
  meta?: {
    timestamp: number;
    requestId?: string;
    language?: string;
    message?: string;
  };
}

export function sendSuccess<T>(res: Response, data: T, status = 200, req?: Request) {
  const language = req ? getLanguageFromRequest(req) : 'zh-CN';
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: Date.now(),
      language,
    },
  };
  return res.status(status).json(response);
}

export function sendError(
  res: Response,
  status: number,
  message: string,
  code = "ERR_GENERIC",
  details?: unknown,
  req?: Request,
) {
  const language = req ? getLanguageFromRequest(req) : 'zh-CN';
  const response: ApiResponse = {
    success: false,
    error: {
      message,
      code,
      details,
    },
    meta: {
      timestamp: Date.now(),
      language,
    },
  };
  return res.status(status).json(response);
}

// 发送国际化成功响应
export function sendI18nSuccess<T>(res: Response, data: T, messageKey: string, status = 200, req?: Request) {
  const language = req ? getLanguageFromRequest(req) : 'zh-CN';
  const message = t(messageKey, language);
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: Date.now(),
      language,
      message,
    },
  };
  return res.status(status).json(response);
}

// 发送国际化错误响应
export function sendI18nError(
  res: Response,
  status: number,
  messageKey: string,
  code = "ERR_GENERIC",
  details?: unknown,
  req?: Request,
) {
  const language = req ? getLanguageFromRequest(req) : 'zh-CN';
  const message = t(messageKey, language);
  const response: ApiResponse = {
    success: false,
    error: {
      message,
      code,
      details,
    },
    meta: {
      timestamp: Date.now(),
      language,
    },
  };
  return res.status(status).json(response);
}
