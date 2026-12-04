import { useEffect } from 'react';

// 検索エンジンに「このページは、検索結果に載せない」と伝える（noindex）。リンクはたどってよい（follow）。
// 検索の結果ページのように、条件の組み合わせで無数にできるページに使う。読みに来てもらえる量を、区の一覧などに集めるため。
export const useNoindex = () => {
  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, follow';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);
};
