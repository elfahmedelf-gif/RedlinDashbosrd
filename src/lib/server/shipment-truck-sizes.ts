// ============================================================================
// مزامنة مقاسات الشاحنات الديناميكية (truckSizes) مع الأعمدة الثابتة القديمة.
//
// مقاسات الشاحنات دلوقتي ديناميكية — مفاتيحها من جدول lookup (load_type).
// الأدمن يضيف/يشيل مقاسات من شاشة القوائم، فتظهر حقولها في نموذج الشحنة تلقائيًا.
// القيم تُخزّن في حقل JSON واحد (truckSizes: { "1.5TON": 2, "3TON": 1, "6M": 1, "10TON": 3 }).
//
// للتوافق مع التقارير والتصديرات القديمة اللي بتقرأ ton15/ton3/m6 مباشرة،
// نُزامنها من truckSizes وفق خريطة المفاتيح المعروفة:
//   • "1.5TON" → ton15
//   • "3TON"   → ton3
//   • "6M"     → m6
// أي مقاس جديد (مثلًا "10TON") يبقى في truckSizes بس (مفيه عمود ثابت له).
// ============================================================================

/** خريطة مفتاح مقاس الشاحنة ← اسم العمود الثابت القديم على Shipment */
const LEGACY_TRUCK_COL: Record<string, string> = {
  '1.5TON': 'ton15',
  '3TON': 'ton3',
  '6M': 'm6',
}

/** مفاتيح المقاسات المعروفة (للأعمدة الثابتة) */
export const LEGACY_TRUCK_KEYS = Object.keys(LEGACY_TRUCK_COL)

/**
 * يطبيع كائن truckSizes من إدخال المستخدم: يحوّل القيم لأرقام ويصفّي الصفر/الفارغ.
 * يُعيد كائن نظيف { key: number } أو null لو فاضي.
 */
export function normalizeTruckSizes(input: any): Record<string, number> | null {
  if (!input || typeof input !== 'object') return null
  const out: Record<string, number> = {}
  for (const [key, raw] of Object.entries(input)) {
    if (raw === null || raw === undefined || raw === '') continue
    const n = Number(raw)
    if (!isFinite(n) || n <= 0) continue
    out[String(key)] = Math.round(n * 100) / 100
  }
  return Object.keys(out).length ? out : null
}

/**
 * يبني بيانات التعديل (data) للمزامنة: يكتب truckSizes ويُزامن ton15/ton3/m6
 * ويعيد truckCount المقترح (مجموع القيم) لو ما اتحددش صراحة.
 * يُستدعى داخل POST و PATCH داخل المعاملة.
 *
 * @param data كائن البيانات الجاري بناؤه للإنشاء/التعديل
 * @param truckSizes القيم المطّبعة (من normalizeTruckSizes) أو null
 * @param explicitTruckCount قيمة truckCount المُدخلة صراحة (إن وُجدت)
 *
 * ملاحظة: لو truckSizes === null (لم تُرسل أصلًا — مثلًا من الاستيراد القديم
 * اللي بيرسل ton15/ton3/m6 مباشرة) لا نلمس الأعمدة الثابتة ولا truckCount،
 * فتبقى قيمها المُدخلة كما هي (توافق كامل مع المسارات القديمة).
 */
export function applyTruckSizes(
  data: any,
  truckSizes: Record<string, number> | null,
  explicitTruckCount?: number | null,
): void {
  // لم تُرسل truckSizes → لا تلمس الأعمدة الثابتة القديمة (توافق الاستيراد/المسارات القديمة)
  if (truckSizes === null) return
  data.truckSizes = truckSizes as any
  // مزامنة الأعمدة الثابتة القديمة من truckSizes
  for (const [key, col] of Object.entries(LEGACY_TRUCK_COL)) {
    const val = truckSizes[key] ?? null
    data[col] = val
  }
  // truckCount تلقائي = مجموع مقاسات الشاحنات (لو لم يُحدد صراحة)
  if (explicitTruckCount === undefined || explicitTruckCount === null) {
    const sum = Object.values(truckSizes).reduce((a, b) => a + b, 0)
    data.truckCount = sum > 0 ? Math.round(sum * 100) / 100 : null
  }
}
