import React, { createContext, useContext, useState, useEffect } from "react";

type Currency = "USD" | "CNY";

interface CurrencyContextType {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  exchangeRate: number; // USD to CNY rate
  formatAmount: (
    amount: number | undefined | null,
    fractionDigits?: number,
  ) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(
  undefined,
);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrency] = useState<Currency>("USD");
  const exchangeRate = 7.2; // Fixed rate for now, could be fetched from API

  // Load saved preference
  useEffect(() => {
    const saved = localStorage.getItem("preferred_currency");
    if (saved === "USD" || saved === "CNY") {
      setCurrency(saved);
    }
  }, []);

  // Save preference on change
  useEffect(() => {
    localStorage.setItem("preferred_currency", currency);
  }, [currency]);

  const formatAmount = (
    amount: number | undefined | null,
    fractionDigits: number = 0,
  ) => {
    if (amount === undefined || amount === null || isNaN(amount)) {
      return currency === "CNY" ? "¥0" : "$0";
    }
    const value = currency === "CNY" ? amount * exchangeRate : amount;
    const symbol = currency === "CNY" ? "¥" : "$";

    return `${symbol}${value.toLocaleString(undefined, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })}`;
  };

  return (
    <CurrencyContext.Provider
      value={{ currency, setCurrency, exchangeRate, formatAmount }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
}
