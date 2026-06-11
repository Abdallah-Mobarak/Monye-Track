// دوال مساعدة تُستخدم في الـ views

// الشهر الحالي بصيغة YYYY-MM
function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// تنسيق المبلغ بفواصل الآلاف
function formatAmount(value) {
  const n = Number(value) || 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// تحويل YYYY-MM لاسم شهر عربي مقروء
const MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

function monthLabel(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_NAMES[idx] || m} ${y}`;
}

// تنسيق التاريخ (YYYY-MM-DD) لعرضه
function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
}

// حساب تقدّم هدف الادّخار: النسبة، المتبقّي، الأيام/الشهور المتبقية، والمطلوب شهريًا
function goalProgress(goal) {
  const target = Number(goal.target_amount) || 0;
  const saved = Number(goal.saved) || 0;
  const remaining = Math.max(target - saved, 0);
  const percent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  const achieved = saved >= target && target > 0;

  let daysLeft = null;
  let monthsLeft = null;
  let requiredMonthly = null;
  let overdue = false;

  if (goal.deadline) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dl = new Date(goal.deadline);
    dl.setHours(0, 0, 0, 0);

    daysLeft = Math.ceil((dl - today) / (1000 * 60 * 60 * 24));

    if (!achieved && daysLeft < 0) {
      overdue = true;
    } else if (!achieved) {
      // عدد الشهور المتبقية (شهر على الأقل)
      monthsLeft = Math.max(1, Math.ceil(daysLeft / 30.44));
      requiredMonthly = remaining / monthsLeft;
    }
  }

  return { target, saved, remaining, percent, achieved, daysLeft, monthsLeft, requiredMonthly, overdue };
}

// معلومات اليوم/الشهر الحالي اللازمة لحسابات الميزانية
function monthClock() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-based
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  // الأيام المتبقّية شاملة النهاردة
  const daysLeft = daysInMonth - dayOfMonth + 1;
  return { daysInMonth, dayOfMonth, daysLeft };
}

/**
 * حسابات الميزانية لبند واحد (فئة أو الإجمالي):
 * - dailyAllowance: المسموح اليومي = الميزانية ÷ أيام الشهر
 * - safeToday: المسموح تصرفه النهاردة عشان تفضل في المسار = المتبقّي ÷ الأيام الفاضلة
 * - expectedByNow: المفروض تكون صرفت كام لحد دلوقتي (وتيرة خطية)
 * - pace: الفرق عن الوتيرة (موجب = بتصرف أكتر من اللازم)
 */
function budgetStats({ monthly, spentMonth, spentToday, clock }) {
  monthly = Number(monthly) || 0;
  spentMonth = Number(spentMonth) || 0;
  spentToday = Number(spentToday) || 0;
  const { daysInMonth, dayOfMonth, daysLeft } = clock;

  const dailyAllowance = daysInMonth > 0 ? monthly / daysInMonth : 0;
  const remaining = monthly - spentMonth;
  const safeToday = daysLeft > 0 ? Math.max(0, remaining) / daysLeft : 0;
  const expectedByNow = dailyAllowance * dayOfMonth;
  const pace = spentMonth - expectedByNow;
  const percent = monthly > 0 ? Math.round((spentMonth / monthly) * 100) : 0;
  const overBudget = monthly > 0 && spentMonth > monthly;
  const todayDiff = dailyAllowance - spentToday; // موجب = وفّرت، سالب = زِدت

  let status = 'none'; // مفيش ميزانية متحددة
  if (monthly > 0) {
    if (overBudget) status = 'over';
    else if (percent >= 90 || pace > dailyAllowance) status = 'warn';
    else status = 'ok';
  }

  return {
    monthly,
    spentMonth,
    spentToday,
    dailyAllowance,
    remaining,
    safeToday,
    expectedByNow,
    pace,
    percent: Math.min(100, percent),
    rawPercent: percent,
    overBudget,
    todayDiff,
    daysLeft,
    status,
  };
}

module.exports = {
  currentMonth,
  formatAmount,
  monthLabel,
  formatDate,
  MONTH_NAMES,
  goalProgress,
  monthClock,
  budgetStats,
};
