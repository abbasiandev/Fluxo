import { useEffect, useRef, useState } from 'react';
import { getProductReviews, ProductReview, submitProductReview } from '@/lib/api';

interface ProductReviewsProps {
  productSlug: string;
  productNameEn: string;
  onSummaryChange?: (summary: { count: number; average: number }) => void;
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value.replace(' ', 'T')));
  } catch {
    return value;
  }
}

function renderStars(count: number) {
  return '★'.repeat(Math.max(0, Math.min(5, Math.round(count)))) + '☆'.repeat(Math.max(0, 5 - Math.round(count)));
}

export function ProductReviews({ productSlug, productNameEn, onSummaryChange }: ProductReviewsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [count, setCount] = useState(0);
  const [average, setAverage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (shouldLoad) return;
    if (typeof window === 'undefined' || !('IntersectionObserver' in window) || !sectionRef.current) {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    if (!shouldLoad) return;
    let cancelled = false;
    setLoading(true);
    setSubmitted(false);
    getProductReviews(productSlug)
      .then((res) => {
        if (cancelled) return;
        setReviews(res.reviews);
        setCount(res.count);
        setAverage(res.average_rating);
        onSummaryChange?.({ count: res.count, average: res.average_rating });
      })
      .catch(() => {
        if (cancelled) return;
        setReviews([]);
        setCount(0);
        setAverage(0);
        onSummaryChange?.({ count: 0, average: 0 });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productSlug, shouldLoad, onSummaryChange]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (authorName.trim().length < 2) {
      setError('لطفاً نام نمایشی خود را وارد کنید (حداقل ۲ حرف).');
      return;
    }
    if (comment.trim().length < 8) {
      setError('لطفاً تجربه خود را کمی کامل‌تر بنویسید (حداقل ۸ کاراکتر).');
      return;
    }
    setBusy(true);
    try {
      await submitProductReview({
        product_slug: productSlug,
        author_name: authorName.trim(),
        rating,
        comment: comment.trim(),
        tracking_code: trackingCode.trim() || undefined,
      });
      setSubmitted(true);
      setAuthorName('');
      setComment('');
      setTrackingCode('');
      setRating(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت دیدگاه ناموفق بود. لطفاً دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section ref={sectionRef} id="reviews" className="product-reviews-section site-container" aria-labelledby="reviews-title">
      <div className="reviews-header">
        <div>
          <h2 id="reviews-title" className="specs-section-title" style={{ textAlign: 'right', marginBottom: 8 }}>
            دیدگاه خریداران درباره {productNameEn}
          </h2>
          {count > 0 ? (
            <div className="review-summary-bar">
              <span className="review-stars" aria-label={`امتیاز ${average} از ۵`}>{renderStars(average)}</span>
              <strong>{average.toLocaleString('fa-IR')} از ۵</strong>
              <span>بر اساس {count.toLocaleString('fa-IR')} دیدگاه تاییدشده</span>
            </div>
          ) : (
            <p className="reviews-empty-lead">
              {loading
                ? 'در حال بارگذاری دیدگاه‌ها...'
                : 'هنوز دیدگاهی تایید نشده است — اگر این اشتراک را از فلوکسو تهیه کرده‌اید، تجربه واقعی خود را ثبت کنید.'}
            </p>
          )}
        </div>
        <button
          type="button"
          className="site-button review-toggle-btn"
          onClick={() => {
            setFormOpen((prev) => !prev);
            setSubmitted(false);
          }}
        >
          {formOpen ? 'بستن فرم دیدگاه' : 'ثبت دیدگاه شما'}
        </button>
      </div>

      {formOpen && (
        <div className="review-form-card">
          {submitted ? (
            <div className="support-form-success" role="status">
              <strong>دیدگاه شما ثبت شد ✓</strong>
              <p>ممنون از همراهی شما! دیدگاهتان پس از بررسی تیم فلوکسو در این صفحه نمایش داده می‌شود.</p>
            </div>
          ) : (
            <form className="review-form" onSubmit={handleSubmit}>
              <div className="review-form-row">
                <label>
                  <span>نام نمایشی</span>
                  <input
                    type="text"
                    placeholder="مثلاً علی رضایی"
                    value={authorName}
                    onChange={(event) => setAuthorName(event.target.value)}
                  />
                </label>
                <label>
                  <span>کد پیگیری سفارش (اختیاری — برای نشان خریدار تاییدشده)</span>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="FLX-ABC123"
                    value={trackingCode}
                    onChange={(event) => setTrackingCode(event.target.value)}
                  />
                </label>
              </div>

              <div className="star-picker-wrap">
                <span>امتیاز شما:</span>
                <div className="star-picker" role="group" aria-label="انتخاب امتیاز از ۱ تا ۵">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`${star} ستاره`}
                      aria-pressed={rating >= star}
                      className={rating >= star ? 'is-active' : undefined}
                      onClick={() => setRating(star)}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <label>
                <span>متن دیدگاه</span>
                <textarea
                  rows={3}
                  placeholder="تجربه‌تان از سرعت فعال‌سازی، کیفیت سرویس و پشتیبانی فلوکسو را بنویسید..."
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
              </label>

              {error && <p className="account-msg is-error">{error}</p>}

              <button type="submit" className="site-button" disabled={busy}>
                {busy ? 'در حال ارسال...' : 'ارسال دیدگاه'}
              </button>
            </form>
          )}
        </div>
      )}

      {!loading && reviews.length > 0 && (
        <div className="reviews-grid">
          {reviews.map((review) => (
            <article key={review.id} className="review-card">
              <div className="review-card-top">
                <div>
                  <strong>{review.author_name}</strong>
                  {review.is_verified_purchase && (
                    <span className="review-verified-badge">خریدار تاییدشده ✓</span>
                  )}
                </div>
                <span className="review-stars" aria-label={`${review.rating} از ۵`}>
                  {renderStars(review.rating)}
                </span>
              </div>
              <p className="review-comment">{review.comment}</p>
              <span className="review-date">{formatDate(review.created_at)}</span>
              {review.admin_reply && (
                <div className="review-admin-reply">
                  <strong>پاسخ فلوکسو:</strong>
                  <p>{review.admin_reply}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default ProductReviews;
