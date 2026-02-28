import fs from 'fs';
import path from 'path';

interface DictionaryEntry {
  term: string;
  language: string;
  translations: {
    [key: string]: string;
  };
  type: 'abbreviation' | 'proper_noun' | 'technical_term';
  category?: string;
  description?: string;
}

export class MultilingualDictionary {
  private dictionary: Map<string, DictionaryEntry>;
  private languageMap: Map<string, Map<string, string>>;

  constructor() {
    this.dictionary = new Map();
    this.languageMap = new Map();
    this.loadDictionary();
  }

  private loadDictionary() {
    const moduleURL = new URL(import.meta.url);
    const modulePath = path.dirname(moduleURL.pathname);
    const dictionaryPath = path.join(modulePath, '../../data/entity-resolution/multilingual_dictionary.json');
    try {
      if (fs.existsSync(dictionaryPath)) {
        const data = fs.readFileSync(dictionaryPath, 'utf8');
        const entries: DictionaryEntry[] = JSON.parse(data);
        entries.forEach(entry => {
          this.addEntry(entry);
        });
      } else {
        // Create default dictionary if it doesn't exist
        this.createDefaultDictionary();
      }
    } catch (error) {
      console.error('Error loading dictionary:', error);
      this.createDefaultDictionary();
    }
  }

  private createDefaultDictionary() {
    const defaultEntries: DictionaryEntry[] = [
      {
        term: 'FDA',
        language: 'en',
        translations: {
          'zh': '美国食品药品监督管理局',
          'en': 'Food and Drug Administration'
        },
        type: 'abbreviation',
        category: 'regulatory',
        description: 'United States Food and Drug Administration'
      },
      {
        term: 'NMPA',
        language: 'en',
        translations: {
          'zh': '国家药品监督管理局',
          'en': 'National Medical Products Administration'
        },
        type: 'abbreviation',
        category: 'regulatory',
        description: 'China National Medical Products Administration'
      },
      {
        term: 'EMA',
        language: 'en',
        translations: {
          'zh': '欧洲药品管理局',
          'en': 'European Medicines Agency'
        },
        type: 'abbreviation',
        category: 'regulatory',
        description: 'European Medicines Agency'
      },
      {
        term: 'rNPV',
        language: 'en',
        translations: {
          'zh': '风险调整净现值',
          'en': 'risk-adjusted Net Present Value'
        },
        type: 'abbreviation',
        category: 'finance',
        description: 'risk-adjusted Net Present Value'
      },
      {
        term: 'PoS',
        language: 'en',
        translations: {
          'zh': '成功概率',
          'en': 'Probability of Success'
        },
        type: 'abbreviation',
        category: 'clinical',
        description: 'Probability of Success in clinical trials'
      },
      {
        term: 'SoC',
        language: 'en',
        translations: {
          'zh': '标准疗法',
          'en': 'Standard of Care'
        },
        type: 'abbreviation',
        category: 'clinical',
        description: 'Standard of Care'
      },
      {
        term: 'GDP',
        language: 'en',
        translations: {
          'zh': '国内生产总值',
          'en': 'Gross Domestic Product'
        },
        type: 'abbreviation',
        category: 'economics',
        description: 'Gross Domestic Product'
      },
      {
        term: 'CAGR',
        language: 'en',
        translations: {
          'zh': '复合年增长率',
          'en': 'Compound Annual Growth Rate'
        },
        type: 'abbreviation',
        category: 'finance',
        description: 'Compound Annual Growth Rate'
      },
      {
        term: 'API',
        language: 'en',
        translations: {
          'zh': '应用程序编程接口',
          'en': 'Application Programming Interface'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Application Programming Interface'
      },
      {
        term: 'AI',
        language: 'en',
        translations: {
          'zh': '人工智能',
          'en': 'Artificial Intelligence'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Artificial Intelligence'
      },
      {
        term: 'ML',
        language: 'en',
        translations: {
          'zh': '机器学习',
          'en': 'Machine Learning'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Machine Learning'
      },
      {
        term: 'DL',
        language: 'en',
        translations: {
          'zh': '深度学习',
          'en': 'Deep Learning'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Deep Learning'
      },
      {
        term: 'NLP',
        language: 'en',
        translations: {
          'zh': '自然语言处理',
          'en': 'Natural Language Processing'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Natural Language Processing'
      },
      {
        term: 'CV',
        language: 'en',
        translations: {
          'zh': '计算机视觉',
          'en': 'Computer Vision'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Computer Vision'
      },
      {
        term: 'IoT',
        language: 'en',
        translations: {
          'zh': '物联网',
          'en': 'Internet of Things'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Internet of Things'
      },
      {
        term: 'AWS',
        language: 'en',
        translations: {
          'zh': '亚马逊云服务',
          'en': 'Amazon Web Services'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Amazon Web Services'
      },
      {
        term: 'GCP',
        language: 'en',
        translations: {
          'zh': '谷歌云平台',
          'en': 'Google Cloud Platform'
        },
        type: 'abbreviation',
        category: 'technology',
        description: 'Google Cloud Platform'
      },
      {
        term: 'Azure',
        language: 'en',
        translations: {
          'zh': '微软 Azure',
          'en': 'Microsoft Azure'
        },
        type: 'proper_noun',
        category: 'technology',
        description: 'Microsoft Azure cloud platform'
      },
      {
        term: 'Biotech',
        language: 'en',
        translations: {
          'zh': '生物技术',
          'en': 'Biotechnology'
        },
        type: 'proper_noun',
        category: 'industry',
        description: 'Biotechnology industry'
      },
      {
        term: 'Pharma',
        language: 'en',
        translations: {
          'zh': '制药',
          'en': 'Pharmaceuticals'
        },
        type: 'proper_noun',
        category: 'industry',
        description: 'Pharmaceutical industry'
      }
    ];

    defaultEntries.forEach(entry => {
      this.addEntry(entry);
    });

    // Save default dictionary to file
    const moduleURL = new URL(import.meta.url);
    const modulePath = path.dirname(moduleURL.pathname);
    const dictionaryPath = path.join(modulePath, '../../data/entity-resolution/multilingual_dictionary.json');
    try {
      fs.writeFileSync(dictionaryPath, JSON.stringify(defaultEntries, null, 2));
    } catch (error) {
      console.error('Error saving default dictionary:', error);
    }
  }

  public addEntry(entry: DictionaryEntry) {
    this.dictionary.set(entry.term.toLowerCase(), entry);
    
    // Build language map for quick lookup
    Object.entries(entry.translations).forEach(([lang, translation]) => {
      if (!this.languageMap.has(lang)) {
        this.languageMap.set(lang, new Map());
      }
      this.languageMap.get(lang)?.set(translation.toLowerCase(), entry.term);
    });
  }

  public getEntry(term: string, language?: string): DictionaryEntry | undefined {
    return this.dictionary.get(term.toLowerCase());
  }

  public translate(term: string, targetLanguage: string): string | undefined {
    const entry = this.dictionary.get(term.toLowerCase());
    if (entry) {
      return entry.translations[targetLanguage];
    }
    
    // Try reverse lookup
    const langMap = this.languageMap.get(targetLanguage);
    if (langMap) {
      const originalTerm = langMap.get(term.toLowerCase());
      if (originalTerm) {
        const originalEntry = this.dictionary.get(originalTerm.toLowerCase());
        return originalEntry?.translations[targetLanguage];
      }
    }
    
    return undefined;
  }

  public getAbbreviation(expanded: string, language: string): string | undefined {
    const langMap = this.languageMap.get(language);
    if (langMap) {
      return langMap.get(expanded.toLowerCase());
    }
    return undefined;
  }

  public expandAbbreviation(abbreviation: string, language: string): string | undefined {
    const entry = this.dictionary.get(abbreviation.toLowerCase());
    if (entry && entry.type === 'abbreviation') {
      return entry.translations[language] || entry.translations['en'];
    }
    return undefined;
  }

  public searchByCategory(category: string): DictionaryEntry[] {
    return Array.from(this.dictionary.values()).filter(entry => entry.category === category);
  }

  public searchByType(type: 'abbreviation' | 'proper_noun' | 'technical_term'): DictionaryEntry[] {
    return Array.from(this.dictionary.values()).filter(entry => entry.type === type);
  }

  public getAllTerms(language: string): string[] {
    const terms: string[] = [];
    this.dictionary.forEach(entry => {
      if (entry.translations[language]) {
        terms.push(entry.translations[language]);
      }
    });
    return terms;
  }

  public updateEntry(term: string, updates: Partial<DictionaryEntry>) {
    const existingEntry = this.dictionary.get(term.toLowerCase());
    if (existingEntry) {
      const updatedEntry = { ...existingEntry, ...updates };
      this.dictionary.set(term.toLowerCase(), updatedEntry);
      
      // Rebuild language map
      this.languageMap.clear();
      this.dictionary.forEach(entry => {
        Object.entries(entry.translations).forEach(([lang, translation]) => {
          if (!this.languageMap.has(lang)) {
            this.languageMap.set(lang, new Map());
          }
          this.languageMap.get(lang)?.set(translation.toLowerCase(), entry.term);
        });
      });
    }
  }

  public deleteEntry(term: string) {
    this.dictionary.delete(term.toLowerCase());
    
    // Rebuild language map
    this.languageMap.clear();
    this.dictionary.forEach(entry => {
      Object.entries(entry.translations).forEach(([lang, translation]) => {
        if (!this.languageMap.has(lang)) {
          this.languageMap.set(lang, new Map());
        }
        this.languageMap.get(lang)?.set(translation.toLowerCase(), entry.term);
      });
    });
  }

  public saveDictionary() {
    const moduleURL = new URL(import.meta.url);
    const modulePath = path.dirname(moduleURL.pathname);
    const dictionaryPath = path.join(modulePath, '../../data/entity-resolution/multilingual_dictionary.json');
    try {
      const entries = Array.from(this.dictionary.values());
      fs.writeFileSync(dictionaryPath, JSON.stringify(entries, null, 2));
      return true;
    } catch (error) {
      console.error('Error saving dictionary:', error);
      return false;
    }
  }
}

// Export singleton instance
export const multilingualDictionary = new MultilingualDictionary();
