import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, Calendar, Clock, Play } from 'lucide-react';
import type { KnowledgeArticleRecord } from '../services/firestoreService';
import { FOUNDATIONAL_KNOWLEDGE_ARTICLES } from '../services/publicCmsFeedService';
import { ResilientImage } from './ResilientImage';
import { HeritageRootsRingsWatermark } from './LandingEditorialArt';

interface HomepageFeaturedKnowledgeSectionProps {
  articles: KnowledgeArticleRecord[];
  onOpenArticle: (article: KnowledgeArticleRecord) => void;
  onOpenKnowledgeCenter: () => void;
}

function stripHtmlToPlainText(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildArticleExcerpt(article: KnowledgeArticleRecord, maxChars = 140): string {
  const source =
    stripHtmlToPlainText(article.description) ||
    stripHtmlToPlainText(article.summary) ||
    stripHtmlToPlainText(article.content);
  if (!source) {
    return 'دراسة معرفية محققة من إصدارات المركز المعرفي في منصة جذوري لتوثيق الأنساب والتاريخ العربي.';
  }
  if (source.length <= maxChars) return source;
  const sliced = source.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function estimateReadMeta(article: KnowledgeArticleRecord): string {
  if (article.type === 'فيديو' && article.duration?.trim()) {
    return article.duration.trim();
  }
  const plain = stripHtmlToPlainText(article.content || article.description || '');
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const minutes = Math.max(2, Math.min(20, Math.round(words / 180)));
  return `${minutes} دقائق قراءة`;
}

function formatArabicDate(rawDate?: string | null): string {
  const clean = (rawDate || '').trim();
  if (!clean) return 'إصدار معرفي';
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  try {
    return parsed.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return clean.split('T')[0];
  }
}

export const HomepageFeaturedKnowledgeSection: React.FC<
  HomepageFeaturedKnowledgeSectionProps
> = ({ articles, onOpenArticle, onOpenKnowledgeCenter }) => {
  const displayArticles =
    articles && articles.length > 0
      ? articles.slice(0, 3)
      : FOUNDATIONAL_KNOWLEDGE_ARTICLES.slice(0, 3);

  return (
    <section
      id="featured-knowledge-center"
      dir="rtl"
      className="scroll-mt-20 bg-gradient-to-b from-[#FAF6EE] to-[#F3ECE0] py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden border-t border-[#E6DAC8]/70"
    >
      {/* Faint decorative heritage watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <HeritageRootsRingsWatermark
          strokeColor="#8E6C4F"
          opacityClass="opacity-[0.045]"
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Editorial Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mx-auto text-center"
        >
          <span className="inline-flex items-center gap-1.5 text-[#C26D4A] bg-[#F4E6DC] border border-[#E5C9B6] px-3.5 py-1 rounded-full text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>المركز المعرفي · دراسات وتحقيقات</span>
          </span>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-extrabold text-[#2C221E] mt-3 leading-tight">
            قراءات تضيء ذاكرة الأنساب والتاريخ
          </h2>

          <p className="text-sm sm:text-base text-[#6B5746] mt-3 leading-relaxed max-w-2xl mx-auto">
            مقالات وأبحاث محققة تستكشف جذور العائلات العربية، والمخطوطات، وحركة القبائل عبر العصور.
          </p>
        </motion.div>

        {/* Luxury 3-Card Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 max-w-7xl mx-auto mt-11 items-stretch">
          {displayArticles.map((article, idx) => {
            const categoryLabel =
              (article.section || '').trim() ||
              (article.category || '').split('-')[0].trim() ||
              'المركز المعرفي';
            const excerpt = buildArticleExcerpt(article, 140);
            const dateLabel = formatArabicDate(
              article.publishDate || article.createdAt
            );
            const readMeta = estimateReadMeta(article);
            const hasCover = Boolean((article.coverImageUrl || '').trim());

            return (
              <motion.article
                key={article.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.42,
                  delay: idx * 0.07,
                  ease: [0.16, 1, 0.3, 1],
                }}
                role="button"
                tabIndex={0}
                onClick={() => onOpenArticle(article)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenArticle(article);
                  }
                }}
                className="group bg-[#FCF9F4] rounded-3xl border border-[#E4D7C5] hover:border-[#C26D4A]/60 overflow-hidden shadow-[0_6px_24px_rgba(44,34,30,0.05)] hover:shadow-[0_16px_38px_rgba(44,34,30,0.11)] hover:-translate-y-1 transition-all duration-300 flex flex-col cursor-pointer text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C26D4A]/60"
              >
                {/* 1. Image Framing (16:10 clean object-cover) */}
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#EAE0D0] shrink-0">
                  {hasCover ? (
                    <ResilientImage
                      src={article.coverImageUrl!}
                      alt={article.title}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#3C2C24] via-[#2C221E] to-[#4A3226] flex items-center justify-center relative overflow-hidden">
                      <div
                        aria-hidden="true"
                        className="absolute inset-3 rounded-2xl border border-[#DFC092]/20"
                      />
                      <div className="w-12 h-12 rounded-2xl bg-[#FAF6EE]/10 border border-[#DFC092]/30 flex items-center justify-center text-[#E5C9B6]">
                        {article.type === 'فيديو' ? (
                          <Play className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <BookOpen className="w-5 h-5" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Soft bottom gradient for depth */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#2C221E]/35 via-[#2C221E]/10 to-transparent"
                  />

                  {/* Floating Category Badge (Top-Right) */}
                  <span className="absolute top-3.5 right-3.5 z-10 bg-[#2C221E]/85 backdrop-blur-md text-[#FAF6EE] text-[11px] font-medium px-3 py-1 rounded-full border border-[#FAF6EE]/10">
                    {categoryLabel}
                  </span>
                </div>

                {/* 2. Card Body */}
                <div className="p-6 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="text-lg font-display font-bold text-[#2C221E] group-hover:text-[#C26D4A] transition-colors leading-snug line-clamp-2 mb-2.5">
                      {article.title}
                    </h3>

                    <p className="text-sm text-[#6B5746] leading-relaxed line-clamp-3">
                      {excerpt}
                    </p>
                  </div>

                  {/* 3. Card Footer */}
                  <div className="border-t border-[#EFE5D6] pt-4 mt-5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-[11px] text-[#7D6654] min-w-0">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Calendar className="w-3.5 h-3.5 shrink-0 text-[#9B7E67]" aria-hidden="true" />
                        <span className="truncate">{dateLabel}</span>
                      </span>
                      <span className="text-[#D8C7B2]" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#9B7E67]" aria-hidden="true" />
                        <span>{readMeta}</span>
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C26D4A] shrink-0 whitespace-nowrap">
                      <span>{article.type === 'فيديو' ? 'شاهد المادة' : 'اقرأ المقال'}</span>
                      <ArrowLeft
                        className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Bottom CTA Button */}
        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={onOpenKnowledgeCenter}
            className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#2C221E] hover:bg-[#C26D4A] text-[#FAF6EE] text-sm font-bold shadow-md transition-all duration-300 cursor-pointer"
          >
            <span>استكشف المزيد من مقالات المركز المعرفي</span>
            <ArrowLeft
              className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </section>
  );
};
