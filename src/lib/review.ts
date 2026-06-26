// 间隔重复复习机制
// 答错次数 → 下次复习间隔
//   1 次 → 1 小时
//   2 次 → 1 天 (24 小时)
//   3 次 → 3 天
//   4 次 → 7 天
//   5+ 次 → 15 天
// 答对 3 次 → 标记掌握

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const REVIEW_INTERVALS: number[] = [
  0, // 占位，wrongCount 从 1 开始
  1 * HOUR,
  1 * DAY,
  3 * DAY,
  7 * DAY,
  15 * DAY,
];

// 连续答对多少次后标记为掌握
export const MASTER_THRESHOLD = 3;

// 根据错误次数返回下次复习间隔（毫秒）
export function getReviewIntervalMs(wrongCount: number): number {
  const idx = Math.min(wrongCount, REVIEW_INTERVALS.length - 1);
  return REVIEW_INTERVALS[idx] ?? 15 * DAY;
}

// 计算下次复习时间
export function getNextReviewTime(wrongCount: number, from: Date = new Date()): Date {
  return new Date(from.getTime() + getReviewIntervalMs(wrongCount));
}

// 人类可读的间隔描述
export function describeInterval(wrongCount: number): string {
  switch (wrongCount) {
    case 1:
      return "1 小时后";
    case 2:
      return "1 天后";
    case 3:
      return "3 天后";
    case 4:
      return "7 天后";
    default:
      return "15 天后";
  }
}

// 判断复习记录是否到期（需要现在复习）
export function isDue(nextReviewTime: Date | null): boolean {
  if (!nextReviewTime) return false;
  return nextReviewTime.getTime() <= Date.now();
}

// 格式化下次复习时间为相对时间描述
export function formatNextReview(nextReviewTime: Date | string | null): string {
  if (!nextReviewTime) return "未安排";
  const time = typeof nextReviewTime === "string" ? new Date(nextReviewTime) : nextReviewTime;
  const diff = time.getTime() - Date.now();
  if (diff <= 0) return "已到期";
  const minutes = Math.floor(diff / (60 * 1000));
  if (minutes < 60) return `${minutes} 分钟后`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时后`;
  const days = Math.floor(hours / 24);
  return `${days} 天后`;
}
