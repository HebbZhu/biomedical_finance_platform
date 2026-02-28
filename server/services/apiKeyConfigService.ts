import {
  OPENAI_API_KEY,
  QWEN_API_KEY,
  AI302_API_KEY,
  AMINER_API_KEY,
  BOCHA_API_KEY,
} from "../config";

export interface ApiKeyStatus {
  name: string;
  key: string;
  configured: boolean;
  label: string;
}

export const getApiKeyStatuses = (): ApiKeyStatus[] => {
  const keys: ApiKeyStatus[] = [
    {
      name: "OPENAI_API_KEY",
      key: "openai",
      configured: !!OPENAI_API_KEY,
      label: "OpenAI (GPT)",
    },
    {
      name: "QWEN_API_KEY",
      key: "qwen",
      configured: !!QWEN_API_KEY,
      label: "阿里云通义千问 (Qwen)",
    },
    {
      name: "AI302_API_KEY",
      key: "302",
      configured: !!AI302_API_KEY,
      label: "302.AI (多模型)",
    },
    {
      name: "AMINER_API_KEY",
      key: "aminer",
      configured: !!AMINER_API_KEY,
      label: "AMiner (学术搜索)",
    },
    {
      name: "BOCHA_API_KEY",
      key: "bocha",
      configured: !!BOCHA_API_KEY,
      label: "博查 (Web搜索)",
    },
  ];

  return keys;
};

export const getConfiguredProviders = (): string[] => {
  const statuses = getApiKeyStatuses();
  return statuses.filter((s) => s.configured).map((s) => s.key);
};

export const getUnconfiguredWarning = (): string | null => {
  const statuses = getApiKeyStatuses();
  const unconfigured = statuses.filter((s) => !s.configured);

  if (unconfigured.length === 0) {
    return null;
  }

  const names = unconfigured.map((s) => s.label).join(", ");
  return `未配置的API Key: ${names}。请在 .env 文件中配置相应的 API Key。`;
};

export const logApiKeyStatus = (): void => {
  const statuses = getApiKeyStatuses();
  const configured = statuses.filter((s) => s.configured);
  const unconfigured = statuses.filter((s) => !s.configured);

  console.log("\n=== API Key 配置状态 ===");
  console.log(`已配置 (${configured.length}/${statuses.length}):`);
  configured.forEach((s) => console.log(`  ✅ ${s.label}`));

  if (unconfigured.length > 0) {
    console.log(`\n未配置 (${unconfigured.length}/${statuses.length}):`);
    unconfigured.forEach((s) => console.log(`  ❌ ${s.label}`));
    console.log("\n请在 .env 文件中配置 API Key 以启用相应功能。");
  }
  console.log("========================\n");
};

export const checkRequiredApiKeys = (
  requiredProviders: string[],
): { valid: boolean; missing: string[] } => {
  const statuses = getApiKeyStatuses();
  const missing: string[] = [];

  for (const provider of requiredProviders) {
    const status = statuses.find((s) => s.key === provider);
    if (!status?.configured) {
      const label = statuses.find((s) => s.key === provider)?.label ?? provider;
      missing.push(label);
    }
  }

  return {
    valid: missing.length === 0,
    missing,
  };
};
