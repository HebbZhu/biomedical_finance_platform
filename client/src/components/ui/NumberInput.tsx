import React, { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";

interface NumberInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "value"
  > {
  value: number;
  onChange: (value: number) => void;
  allowNegative?: boolean;
  decimals?: number;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onChange,
  allowNegative = false,
  decimals = 2,
  className,
  ...props
}) => {
  const [inputValue, setInputValue] = useState<string>(value.toString());

  // 当外部 value 变化时，同步更新内部 inputValue
  useEffect(() => {
    // 只有当 value 与当前解析后的 inputValue 不一致时才更新，避免输入过程中的光标跳动
    const parsedInput = parseFloat(inputValue);
    if (parsedInput !== value && !(Number.isNaN(parsedInput) && value === 0)) {
      setInputValue(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);

    // 尝试解析数字
    if (newValue === "" || newValue === "-") {
      onChange(0); // 空值或负号暂存为 0
      return;
    }

    const parsed = parseFloat(newValue);
    if (!isNaN(parsed)) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    // 失去焦点时，格式化显示
    const parsed = parseFloat(inputValue);
    if (isNaN(parsed)) {
      setInputValue("0");
      onChange(0);
    } else {
      // 可以在这里做格式化，比如保留小数位，但为了用户体验通常保持原样或简单规范化
      setInputValue(parsed.toString());
    }
  };

  return (
    <Input
      type="number"
      value={inputValue}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
      step="any"
      {...props}
    />
  );
};
