# 🔄 Distributed Saga Multi-Service Coordinator

> TypeScript + Node.js + Express — محاكاة نمط Saga لتنسيق المعاملات الموزعة مع التعويض التلقائي عند الفشل

---

## 📌 نظرة عامة

هذا المشروع يُحاكي بيئة **Vacation Order Coordinator** حقيقية، حيث يتم تنسيق حجز الرحلة والفندق والتاكسي عبر 3 microservices منفصلة باستخدام **Saga Orchestration Pattern**. إذا فشلت أي خدمة، يُنفّذ النظام تلقائياً عمليات تعويض عكسية (Compensating Transactions) لاستعادة الاتساق.

---

## 🛠️ التقنيات المستخدمة

| التقنية | الدور |
|---|---|
| TypeScript | لغة البرمجة الرئيسية |
| Node.js | بيئة التشغيل |
| Express.js | خادم الويب والـ API |
| tsx | تشغيل TypeScript مباشرة |

---

## 🧠 المفاهيم المُطبَّقة

### 1. Saga Orchestration Pattern
بدلاً من transaction واحدة ضخمة (ACID)، الـ Saga تقسّم العملية إلى سلسلة من الـ local transactions المستقلة ينسّقها Orchestrator مركزي.

### 2. Compensating Transactions — التعويض العكسي
كل خطوة عندها عملية تعويض معاكسة تُنفَّذ عند الفشل:

| الخطوة | Action | Compensation |
|---|---|---|
| Billing API | Hold $250.00 | RefundCharge $250.00 |
| Inventory Service | Lock SKU Items | UnlockSKU |
| Logistics Endpoint | Generate Manifest | ReclaimCourierBooking |

### 3. Backward Recovery — الاسترداد العكسي
عند الفشل، تُنفَّذ التعويضات بالترتيب العكسي من آخر خطوة نجحت:
```
Step 1 ✅ → Step 2 ✅ → Step 3 ❌
                ↓
Rollback Step 2 → Rollback Step 1
```

### 4. Step Status Lifecycle
```
PENDING → SUCCESS → (إذا فشل لاحق) → COMPENSATED
        → FAILED
```

---

## 📂 هيكل الملفات

```
Distributed_Saga-Master/
├── src/
│   └── services/
│       └── SagaOrchestrator.ts   ← كل منطق Saga + Express Server
├── package.json
├── tsconfig.json
└── README.md
```

---

## ⚙️ المتطلبات

- Node.js >= 18
- npm

---

## 🚀 طريقة التشغيل

### الخطوة 1 — استنساخ المشروع

```bash
git clone <https://github.com/omamaMhd/Distributed_Saga-Master>
cd Distributed_Saga-Master
```

### الخطوة 2 — تثبيت الـ dependencies

```bash
npm install
npm install -D @types/express @types/node
```

### الخطوة 3 — تشغيل السيرفر

```bash
npx tsx src/services/SagaOrchestrator.ts
```

يجب أن ترى:
```
🚀 [MASTER SAGA READY] Orchestrator running live at http://127.0.0.1:8080
```

### الخطوة 4 — افتح المتصفح

```
http://127.0.0.1:8080
```

---

## 🧪 سيناريوهات الاختبار

### ✅ سيناريو 1 — Success Flow (كلشي يمشي)

اضغط **🟢 Success Flow** أو **Place Atomic Checkout Order**

**النتيجة في الـ Monitor:**
```
🚀 [SAGA START] Starting execution sequence for Vacation Booking workflow...
⚡ [STEP 1] Invoking Billing API -> Action: Hold Amount $250.00
✅ [SUCCESS] Billing API phase completed locally.
⚡ [STEP 2] Invoking Inventory Service -> Action: Lock Physical SKU Items
✅ [SUCCESS] Inventory Service phase completed locally.
⚡ [STEP 3] Invoking Logistics Endpoint -> Action: Generate Shipping Manifest
✅ [SUCCESS] Logistics Endpoint phase completed locally.
🎉 [SAGA SUCCESS] All distributed microservice steps committed natively!
```

---

### ❌ سيناريو 2 — Fail at Billing (فشل في أول خطوة)

اضغط **💥 Fail Billing**

**النتيجة:** لا يوجد شيء للتعويض عنه — الـ Saga تتوقف مباشرة.

```
⚡ [STEP 1] Invoking Billing API -> Action: Hold Amount $250.00
❌ [FAILURE INJECTED] Billing API encountered a non-recoverable error code!
⚠️ [BACKWARD RECOVERY] Initiating compensating rollbacks in reverse chronological order...
🛑 [ROLLBACK COMPLETE] Global cluster state synchronized back to base checkpoint.
```

---

### ❌ سيناريو 3 — Fail at Inventory (فشل في منتصف العملية)

اضغط **💥 Fail Inventory**

**النتيجة:** يُعوَّض عن Billing فقط (الوحيدة التي نجحت).

```
⚡ [STEP 1] Invoking Billing API -> Action: Hold Amount $250.00
✅ [SUCCESS] Billing API phase completed locally.
⚡ [STEP 2] Invoking Inventory Service -> Action: Lock Physical SKU Items
❌ [FAILURE INJECTED] Inventory Service encountered a non-recoverable error code!
⚠️ [BACKWARD RECOVERY] Initiating compensating rollbacks in reverse chronological order...
🔄 [ROLLBACK] Invoking compensation on: Billing API -> Compensate: RefundCharge ($250.00)
🛑 [ROLLBACK COMPLETE] Global cluster state synchronized back to base checkpoint.
```

---

### ❌ سيناريو 4 — Fail at Logistics (فشل في آخر خطوة)

اضغط **💥 Fail Logistics**

**النتيجة:** يُعوَّض عن Inventory ثم Billing بالترتيب العكسي.

```
✅ [SUCCESS] Billing API phase completed locally.
✅ [SUCCESS] Inventory Service phase completed locally.
❌ [FAILURE INJECTED] Logistics Endpoint encountered a non-recoverable error code!
🔄 [ROLLBACK] Compensation on: Inventory Service -> Compensate: UnlockSKU
🔄 [ROLLBACK] Compensation on: Billing API -> Compensate: RefundCharge ($250.00)
🛑 [ROLLBACK COMPLETE]
```

---

## 🔑 منطق الكود الأساسي

### Sequential Execution
```typescript
for (let i = 0; i < this.steps.length; i++) {
    await step.execute();       // تنفيذ الخطوة
    executedIndices.push(i);    // تسجيل النجاح
}
```

### Backward Recovery
```typescript
// التعويض بالترتيب العكسي
for (let j = executedIndices.length - 1; j >= 0; j--) {
    await this.steps[executedIndices[j]].compensate();
}
```

### Failure Injection
```typescript
if (failAtService === step.service) {
    step.status = 'FAILED';
    await this.executeCompensations(executedIndices);
    return false;
}
```

---

## 🌐 الـ API Endpoints

| Method | Route | الوظيفة |
|---|---|---|
| GET | `/` | عرض الـ Dashboard التفاعلي |
| POST | `/run-saga` | تشغيل الـ Saga مع تحديد نقطة الفشل |

**Body لـ POST /run-saga:**
```json
{ "failAt": "none" }             // Success
{ "failAt": "Billing API" }      // Fail at Billing
{ "failAt": "Inventory Service"} // Fail at Inventory
{ "failAt": "Logistics Endpoint"}// Fail at Logistics
```

---

## ✅ Task Checklist

| المطلوب | الحالة |
|---|---|
| Sequential multi-step coordination | ✅ |
| Failure injection per service | ✅ |
| Backward compensating rollbacks | ✅ |
| Transaction log Console Monitor | ✅ |
| Step status (PENDING/SUCCESS/FAILED/COMPENSATED) | ✅ |
| Cluster Topology visualization | ✅ |
| Saga Outcome message | ✅ |