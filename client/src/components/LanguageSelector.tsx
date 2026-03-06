import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTheme } from 'next-themes';

export function LanguageSelector() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();

  const handleLanguageChange = (value: string) => {
    i18n.changeLanguage(value);
    localStorage.setItem('language', value);
  };

  const handleThemeChange = (value: string) => {
    setTheme(value);
  };

  return (
    <div className="flex items-center gap-4">
      <Select value={i18n.language} onValueChange={handleLanguageChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder={t('common.language')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="zh-CN">{t('languages.zh-CN')}</SelectItem>
          <SelectItem value="en-US">{t('languages.en-US')}</SelectItem>
        </SelectContent>
      </Select>
      <Select value={theme || 'system'} onValueChange={handleThemeChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder={t('common.theme')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="light">{t('common.light')}</SelectItem>
          <SelectItem value="dark">{t('common.dark')}</SelectItem>
          <SelectItem value="system">{t('common.system')}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

export default LanguageSelector;