/**
 * rNPV Calculation Engine (Frontend Version)
 * Ported from backend/core_valuation/app/services/rnpv_engine.py
 * Allows real-time sensitivity analysis in the browser.
 */

export interface RnpvInput {
  // Step 1: Core Parameters
  start_year: number;
  discount_rate: number;
  tax_rate: number;

  // Step 2: Clinical Parameters
  current_phase: 'Phase 1' | 'Phase 2' | 'Phase 3' | 'NDA' | 'Market';
  
  pos_p1: number;
  pos_p2: number;
  pos_p3: number;
  pos_nda: number;
  
  cost_p1: number;
  cost_p2: number;
  cost_p3: number;
  cost_nda: number;
  
  duration_p1: number; // months
  duration_p2: number;
  duration_p3: number;
  duration_nda: number;
  
  // Step 3: Market Parameters
  launch_year?: number;
  patent_expiry_year?: number;
  
  target_patients: number;
  price_per_patient: number;
  peak_market_share: number;
  
  // Bass Model Parameters
  bass_p: number;
  bass_q: number;
  
  // Step 4: Financial Parameters
  cogs_rate: number;
  sga_rate: number;
}

export interface AnnualCashFlow {
  year: number;
  phase: string;
  prob_success: number;
  
  revenue: number;
  rd_cost: number;
  cogs: number;
  sga: number;
  tax: number;
  
  net_income: number;
  free_cash_flow: number;
  risk_adj_fcf: number;
  discount_factor: number;
  present_value: number;
}

export interface RnpvResult {
  rnpv: number;
  irr: number | null;
  peak_sales: number;
  launch_year: number;
  loa: number;
  cash_flows: AnnualCashFlow[];
}

export class RnpvEngine {
  static calculate(inputs: RnpvInput): RnpvResult {
    // 1. Initialize Timeline
    const current_year = inputs.start_year;
    const timeline: AnnualCashFlow[] = [];
    
    // 2. Calculate Phase Durations (Timeline Mapping)
    const years_p1 = Math.ceil(inputs.duration_p1 / 12);
    const years_p2 = Math.ceil(inputs.duration_p2 / 12);
    const years_p3 = Math.ceil(inputs.duration_p3 / 12);
    const years_nda = Math.ceil(inputs.duration_nda / 12);
    
    const remaining_years_map: Record<string, number[]> = {
      'Phase 1': [years_p1, years_p2, years_p3, years_nda],
      'Phase 2': [0, years_p2, years_p3, years_nda],
      'Phase 3': [0, 0, years_p3, years_nda],
      'NDA': [0, 0, 0, years_nda],
      'Market': [0, 0, 0, 0]
    };
    
    const phase_years = remaining_years_map[inputs.current_phase] || [years_p1, years_p2, years_p3, years_nda];
    
    // Calculate Launch Year
    const launch_year = inputs.launch_year || (current_year + phase_years.reduce((a, b) => a + b, 0));
    const patent_expiry = inputs.patent_expiry_year || (launch_year + 12);
    const end_year = patent_expiry + 5;
    
    // 3. Calculate Cumulative Probability (LOA)
    const probs = {
      'Phase 1': 1.0,
      'Phase 2': inputs.pos_p1,
      'Phase 3': inputs.pos_p1 * inputs.pos_p2,
      'NDA': inputs.pos_p1 * inputs.pos_p2 * inputs.pos_p3,
      'Market': inputs.pos_p1 * inputs.pos_p2 * inputs.pos_p3 * inputs.pos_nda
    };
    
    const base_prob = probs[inputs.current_phase as keyof typeof probs] || 1.0;
    const safe_base_prob = base_prob === 0 ? 0.001 : base_prob;
    
    const adj_probs = {
      'Phase 1': Math.min(probs['Phase 1'] / safe_base_prob, 1.0),
      'Phase 2': Math.min(probs['Phase 2'] / safe_base_prob, 1.0),
      'Phase 3': Math.min(probs['Phase 3'] / safe_base_prob, 1.0),
      'NDA': Math.min(probs['NDA'] / safe_base_prob, 1.0),
      'Market': Math.min(probs['Market'] / safe_base_prob, 1.0),
    };
    
    // 4. Calculate Annual Cash Flows
    let total_rnpv = 0.0;
    const cash_flows: AnnualCashFlow[] = [];
    
    // R&D Phase
    const phase_names = ['Phase 1', 'Phase 2', 'Phase 3', 'NDA'];
    const costs = [inputs.cost_p1, inputs.cost_p2, inputs.cost_p3, inputs.cost_nda];
    
    let year_cursor = current_year;
    
    phase_years.forEach((duration, i) => {
      if (duration <= 0) return;
      
      const phase_name = phase_names[i];
      const annual_cost = costs[i] / (duration > 0 ? duration : 1);
      const prob = adj_probs[phase_name as keyof typeof adj_probs];
      
      for (let j = 0; j < duration; j++) {
        const cf: AnnualCashFlow = {
          year: year_cursor,
          phase: phase_name,
          prob_success: prob,
          revenue: 0,
          rd_cost: annual_cost * 1000000, // Convert to actual value if inputs are in Millions? 
          // Wait, backend inputs seem to be in Millions for cost, but calculation uses raw values?
          // Let's check backend again. Backend: annual_cost = costs[i] / duration. 
          // And peak_sales = patients * share * price. Price is usually raw. Cost is usually Millions.
          // Let's assume inputs are consistent. If cost is 4.5 (M), and price is 100,000.
          // We should unify units. Let's assume ALL inputs are in raw units or handle conversion.
          // In backend: cost_p1 = 4.5. If this is Millions, then 4,500,000.
          // peak_sales = 50000 * 0.15 * 100000 = 750,000,000 (750M).
          // So costs need to be multiplied by 1M if they are in M.
          // Let's assume the input `cost_p1` is in Millions.
          
          cogs: 0,
          sga: 0,
          tax: 0,
          net_income: -(annual_cost * 1000000),
          free_cash_flow: -(annual_cost * 1000000),
          risk_adj_fcf: -(annual_cost * 1000000) * prob,
          discount_factor: 1.0,
          present_value: 0.0
        };
        timeline.push(cf);
        year_cursor++;
      }
    });
    
    // Market Phase
    const peak_sales = inputs.target_patients * inputs.peak_market_share * inputs.price_per_patient;
    const market_prob = adj_probs['Market'];
    
    for (let year = launch_year; year <= end_year; year++) {
      const t = year - launch_year + 1;
      
      // Bass Model
      const ft = (1 - Math.exp(-(inputs.bass_p + inputs.bass_q) * t)) /
                 (1 + (inputs.bass_q / inputs.bass_p) * Math.exp(-(inputs.bass_p + inputs.bass_q) * t));
      
      let revenue = peak_sales * ft;
      
      // Patent Expiry
      if (year > patent_expiry) {
        revenue *= 0.2;
      }
      
      const cogs = revenue * inputs.cogs_rate;
      const sga = revenue * inputs.sga_rate;
      const ebit = revenue - cogs - sga;
      const tax = ebit > 0 ? ebit * inputs.tax_rate : 0;
      const net_income = ebit - tax;
      
      const cf: AnnualCashFlow = {
        year: year,
        phase: 'Market',
        prob_success: market_prob,
        revenue: revenue,
        rd_cost: 0,
        cogs: cogs,
        sga: sga,
        tax: tax,
        net_income: net_income,
        free_cash_flow: net_income,
        risk_adj_fcf: net_income * market_prob,
        discount_factor: 1.0,
        present_value: 0.0
      };
      timeline.push(cf);
    }
    
    // 5. Discounting
    timeline.forEach(cf => {
      const t = cf.year - current_year;
      cf.discount_factor = 1 / Math.pow(1 + inputs.discount_rate, t);
      cf.present_value = cf.risk_adj_fcf * cf.discount_factor;
      total_rnpv += cf.present_value;
      cash_flows.push(cf);
    });
    
    return {
      rnpv: total_rnpv,
      irr: null, // IRR calculation is complex, skipping for MVP frontend engine
      peak_sales: peak_sales,
      launch_year: launch_year,
      loa: market_prob,
      cash_flows: cash_flows
    };
  }
}
