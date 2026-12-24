export interface BlogCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface PostSummary {
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  category: string;
  publishedAt: string;
  readTime: number;
}

export const BLOG_CATEGORIES: BlogCategory[] = [
  {
    id: 'guides',
    name: 'راهنمای استفاده',
    description: 'آموزش‌های گام به گام استفاده از ابزارهای هوش مصنوعی',
    icon: '',
  },
  {
    id: 'news',
    name: 'اخبار و به‌روزرسانی',
    description: 'آخرین اخبار دنیای هوش مصنوعی',
    icon: '',
  },
  {
    id: 'comparison',
    name: 'مقایسه محصولات',
    description: 'مقایسه جامع ابزارهای مختلف AI',
    icon: '',
  },
  {
    id: 'tips',
    name: 'نکات و ترفندها',
    description: 'ترفندهای کاربردی برای بهره‌وری بیشتر',
    icon: '',
  },
];
