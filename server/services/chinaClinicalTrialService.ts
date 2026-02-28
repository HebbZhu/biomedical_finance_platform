const fetchWithTimeout = async (
  url: string,
  options: RequestInit & { timeout?: number } = {},
): Promise<Response> => {
  const { timeout = 10000, ...fetchOptions } = options;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(id);
  }
};

export interface CDEClinicalTrial {
  id: string;
  registrationNumber: string;
  drugName: string;
  indication: string;
  phase: string;
  status: string;
  sponsorName: string;
  startDate: string;
  completionDate: string | null;
  targetEnrollment: number | null;
  actualEnrollment: number | null;
}

const CDE_BASE_URL = "https://www.chinadrugtrials.org.cn";

const parseHtmlTrialId = (html: string): string | null => {
  const idMatch = html.match(/id=([a-f0-9]+)/i);
  return idMatch ? idMatch[1] : null;
};

const parseHtmlTrialList = async (
  html: string,
): Promise<{ id: string; regNumber: string; title: string }[]> => {
  const results: { id: string; regNumber: string; title: string }[] = [];
  
  const titleRegex = /<a[^>]*href="[^"]*id=([a-f0-9]+)[^"]*"[^>]*>([^<]+CTR\d+[^<]+)<\/a>/gi;
  let match;
  while ((match = titleRegex.exec(html)) !== null) {
    results.push({
      id: match[1],
      regNumber: match[2].trim(),
      title: match[2].trim(),
    });
  }
  
  return results;
};

export const searchCDETrialsByKeyword = async (
  keyword: string,
  pageSize: number = 10,
): Promise<CDEClinicalTrial[]> => {
  try {
    const encodedKeyword = encodeURIComponent(keyword);
    const url = `${CDE_BASE_URL}/clinicaltrials.searchlist.dhtml?keyword=${encodedKeyword}`;
    
    const response = await fetchWithTimeout(url, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "text/html,application/xhtml+xml",
      },
    });
    
    if (!response.ok) {
      console.error(`CDE search failed: ${response.status}`);
      return [];
    }
    
    const html = await response.text();
    const trials = await parseHtmlTrialList(html);
    
    const limitedTrials = trials.slice(0, pageSize);
    const detailedTrials: CDEClinicalTrial[] = [];
    
    for (const trial of limitedTrials) {
      try {
        const detailUrl = `${CDE_BASE_URL}/clinicaltrials.searchlistdetail.dhtml?id=${trial.id}`;
        const detailResponse = await fetchWithTimeout(detailUrl, {
          method: "GET",
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          },
        });
        
        if (detailResponse.ok) {
          const detailHtml = await detailResponse.text();
          const trialData = parseTrialDetailHtml(detailHtml, trial.regNumber);
          if (trialData) {
            detailedTrials.push(trialData);
          }
        }
      } catch (e) {
        console.error(`Failed to fetch trial detail: ${trial.id}`, e);
      }
    }
    
    return detailedTrials;
  } catch (error) {
    console.error("CDE search error:", error);
    return [];
  }
};

const parseTrialDetailHtml = (
  html: string,
  regNumber: string,
): CDEClinicalTrial | null => {
  try {
    const extractField = (label: string): string | null => {
      const patterns = [
        new RegExp(`${label}[\\s：:]*([^<\\n]+)`, "i"),
        new RegExp(`<td[^>]*>\\s*${label}\\s*</td>\\s*<td[^>]*>([^<]+)</td>`, "i"),
      ];
      for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match && match[1]) {
          return match[1].trim();
        }
      }
      return null;
    };
    
    const drugName = extractField("药物名称") || extractField("试验药") || "";
    const indication = extractField("适应症") || "";
    const phase = extractField("试验分期") || "";
    const status = extractField("试验状态") || "";
    const sponsorName = extractField("申请人名称") || extractField("申办者") || "";
    
    const dateMatch = html.match(/(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?)/);
    const startDate = dateMatch ? dateMatch[1].replace(/[年月日]/g, "-").replace(/-$/, "") : "";
    
    const targetMatch = html.match(/目标.*?(\d+)/);
    const targetEnrollment = targetMatch ? parseInt(targetMatch[1], 10) : null;
    
    const actualMatch = html.match(/实际.*?(\d+)/);
    const actualEnrollment = actualMatch ? parseInt(actualMatch[1], 10) : null;
    
    return {
      id: regNumber,
      registrationNumber: regNumber,
      drugName: drugName.replace(/<[^>]+>/g, "").trim(),
      indication: indication.replace(/<[^>]+>/g, "").trim(),
      phase: phase.replace(/<[^>]+>/g, "").trim(),
      status: status.replace(/<[^>]+>/g, "").trim(),
      sponsorName: sponsorName.replace(/<[^>]+>/g, "").replace(/\//g, ", ").trim(),
      startDate,
      completionDate: null,
      targetEnrollment,
      actualEnrollment,
    };
  } catch (error) {
    console.error("Failed to parse trial detail:", error);
    return null;
  }
};

export const getCDETrialByRegistrationNumber = async (
  regNumber: string,
): Promise<CDEClinicalTrial | null> => {
  const trials = await searchCDETrialsByKeyword(regNumber, 1);
  return trials.length > 0 ? trials[0] : null;
};

export const searchSponsorTrials = async (
  sponsorName: string,
  pageSize: number = 20,
): Promise<CDEClinicalTrial[]> => {
  return searchCDETrialsByKeyword(sponsorName, pageSize);
};

export const searchDrugTrials = async (
  drugName: string,
  pageSize: number = 20,
): Promise<CDEClinicalTrial[]> => {
  return searchCDETrialsByKeyword(drugName, pageSize);
};
