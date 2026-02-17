// Project Data Architecture
// Defines the structure for the "Dynamic Monitoring Terminal"

import { EnterpriseSchema, ValuationResponse } from './api';

// 1. Base Layer: Metadata
export interface ProjectMetadata {
  id: string;
  name: string;
  code?: string; // Stock code (e.g., "600276.SH", "HRTX")
  description?: string;
  created_at: string;
  updated_at: string;
  tags?: string[];
}

// 2. Static Model Layer: The "Valuation Model"
// This contains the inputs and parameters that define the valuation
export interface ProjectStaticModel {
  // Core valuation inputs
  enterprise_params: EnterpriseSchema;
  
  // Extended static attributes (e.g., epidemiology, scientific data)
  // These are less likely to change frequently
  epidemiology?: Record<string, any>;
  scientific_data?: Record<string, any>;
  
  // Versioning for the model
  version: string;
  last_calibrated: string;
}

// 3. Dynamic Market Layer: Real-time/External Data
// This is "plug-in" data that refreshes frequently
export interface ProjectMarketData {
  stock_price?: number;
  currency?: string;
  market_cap?: number;
  change_percent?: number;
  last_updated?: string;
  
  // Comparison metrics (Model vs Market)
  valuation_gap?: number; // (Model Value - Market Cap) / Market Cap
  status?: 'undervalued' | 'overvalued' | 'fair';
}

// 4. Result Layer: The output of the valuation model
export interface ProjectValuationResult extends ValuationResponse {
  // Inherits all fields from ValuationResponse (rNPV, cash flows, etc.)
  generated_at: string;
}

// 5. The Aggregate Project Entity
export interface Project {
  metadata: ProjectMetadata;
  static_data: ProjectStaticModel;
  market_data?: ProjectMarketData;
  latest_valuation?: ProjectValuationResult;
  
  // History of valuations
  valuation_history?: Array<{
    id: string;
    date: string;
    total_value: number;
  }>;
}

// Helper to create a new empty project
export const createEmptyProject = (name: string, code?: string): Project => ({
  metadata: {
    id: crypto.randomUUID(),
    name,
    code,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  static_data: {
    enterprise_params: {
      company_name: name,
      financials: { cash_equivalents: 0, total_debt: 0, shares_outstanding: 0 },
      platform: { value: 0, description: '' },
      pipelines: []
    },
    version: '1.0.0',
    last_calibrated: new Date().toISOString(),
  }
});
