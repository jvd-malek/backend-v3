import { db } from '../db/index.js';
import { notifications } from '../db/schema/index.js';
import type { notificationTypeEnum } from '../db/schema/notification.js';

type NotificationType = typeof notificationTypeEnum.enumValues[number];

interface SendNotificationParams {
  userId: string;
  projectId: string;
  title: string;
  body: string;
  type: NotificationType;
  targetType?: string;
  targetId?: string;
}

export async function sendNotification(params: SendNotificationParams) {
  await db.insert(notifications).values({
    userId: params.userId,
    projectId: params.projectId,
    title: params.title,
    body: params.body,
    type: params.type,
    targetType: params.targetType || null,
    targetId: params.targetId || null,
  });
}

interface BroadcastNotificationParams {
  projectId: string;
  title: string;
  body: string;
  type: NotificationType;
  targetType?: string;
  targetId?: string;
}

export async function broadcastNotification(params: BroadcastNotificationParams) {
  await db.insert(notifications).values({
    userId: null,
    projectId: params.projectId,
    title: params.title,
    body: params.body,
    type: params.type,
    targetType: params.targetType || null,
    targetId: params.targetId || null,
  });
}

// ──────────────────────────────────────────────
// 📦 الگوهای پیام‌ها با لحن گرم و صمیمی
// ──────────────────────────────────────────────

export const NotificationTemplates = {
  
  // ──────────────── 🛒 سفارشات ────────────────
  
  orderCreated: (orderId: string) => ({
    title: '✨ سفارش شما ثبت شد!',
    body: `سفارش شماره ${orderId.slice(0, 8)} با موفقیت ثبت شد. به زودی وضعیتش رو به‌روز می‌کنیم.`,
    type: 'order' as NotificationType,
  }),
  
  orderPaid: (orderId: string) => ({
    title: '✅ پرداخت شما تایید شد!',
    body: `پرداخت سفارش ${orderId.slice(0, 8)} با موفقیت انجام شد. ممنون از اعتمادتون ❤️`,
    type: 'order' as NotificationType,
  }),
  
  orderStatusChanged: (orderId: string, status: string) => {
    const statusMap: Record<string, string> = {
      processing: '📦 در حال پردازش',
      shipped: '🚚 ارسال شد',
      delivered: '📬 تحویل داده شد',
      cancelled: '❌ لغو شد',
      refunded: '💰 بازگشت وجه',
    };
    return {
      title: '📢 بروزرسانی وضعیت سفارش',
      body: `وضعیت سفارش ${orderId.slice(0, 8)} به "${statusMap[status] || status}" تغییر کرد.`,
      type: 'order' as NotificationType,
    };
  },
  
  orderCancelled: (orderId: string) => ({
    title: '❌ لغو سفارش',
    body: `سفارش ${orderId.slice(0, 8)} لغو شد. در صورت نیاز با پشتیبانی تماس بگیرید.`,
    type: 'order' as NotificationType,
  }),

  // ──────────────── 🎫 تیکت‌ها ────────────────
  
  ticketCreated: (ticketId: string) => ({
    title: '🎫 تیکت شما ثبت شد',
    body: `تیکت شماره ${ticketId.slice(0, 8)} با موفقیت ثبت شد. تیم پشتیبانی در اسرع وقت پاسخ میده.`,
    type: 'ticket' as NotificationType,
  }),
  
  ticketReplied: (ticketId: string) => ({
    title: '💬 پاسخ جدید به تیکت شما',
    body: `پاسخ جدیدی برای تیکت ${ticketId.slice(0, 8)} ارسال شده. برید ببینید چی گفته!`,
    type: 'ticket' as NotificationType,
  }),
  
  ticketClosed: (ticketId: string) => ({
    title: '✅ تیکت شما بسته شد',
    body: `تیکت ${ticketId.slice(0, 8)} توسط پشتیبانی بسته شد. اگه سوالی دارید، خوشحالیم کمک کنیم 🌸`,
    type: 'ticket' as NotificationType,
  }),
  
  ticketStatusChanged: (ticketId: string, status: string) => ({
    title: '📌 بروزرسانی وضعیت تیکت',
    body: `وضعیت تیکت ${ticketId.slice(0, 8)} به "${status === 'in_progress' ? 'در حال بررسی' : status}" تغییر کرد.`,
    type: 'ticket' as NotificationType,
  }),

  // ──────────────── 🎁 کوپن‌ها ────────────────
  
  couponCreated: (code: string, discount: number) => ({
    title: '🎉 یه کوپن تخفیف ویژه براتون!',
    body: `کد ${code} با ${discount}% تخفیف براتون فعال شد. عجله کنید که این فرصت رو از دست ندید! 🔥`,
    type: 'coupon' as NotificationType,
  }),
  
  couponExpiringSoon: (code: string, days: number) => ({
    title: '⏰ کوپنتون داره تموم میشه!',
    body: `کد ${code} فقط ${days} روز دیگه اعتبار داره. همین الان استفاده کنید که پشیمون نشید 😉`,
    type: 'coupon' as NotificationType,
  }),
  
  couponUsed: (code: string) => ({
    title: '✅ استفاده از کوپن',
    body: `کد ${code} با موفقیت اعمال شد. تخفیف به سبد خرید شما اضافه شد 🛍️`,
    type: 'coupon' as NotificationType,
  }),
  
  couponExpired: (code: string) => ({
    title: '⏳ کوپن منقضی شد',
    body: `کد ${code} منقضی شد. ولی نگران نباشید، به زودی تخفیف‌های جدید می‌رسه! 🌟`,
    type: 'coupon' as NotificationType,
  }),

  // ──────────────── 📚 دوره‌ها ────────────────
  
  enrollmentSuccess: (courseTitle: string) => ({
    title: '🎓 ثبت‌نام شما تایید شد!',
    body: `به دوره "${courseTitle}" خوش اومدید! امیدواریم بهترین تجربه رو داشته باشید 🌱`,
    type: 'enrollment' as NotificationType,
  }),
  
  coursePublished: (courseTitle: string) => ({
    title: '🔥 دوره جدید منتشر شد!',
    body: `دوره "${courseTitle}" توی سایت قرار گرفت. همین حالا برید ببینیدش! 👀`,
    type: 'course' as NotificationType,
  }),
  
  courseUpdated: (courseTitle: string) => ({
    title: '📝 بروزرسانی دوره',
    body: `دوره "${courseTitle}" به‌روز شد. محتوای جدید رو از دست ندید! ✨`,
    type: 'course' as NotificationType,
  }),
  
  newInstructorEnrollment: (courseTitle: string, studentName: string) => ({
    title: '👤 ثبت‌نام جدید در دوره شما',
    body: `${studentName} تازه در دوره "${courseTitle}" ثبت‌نام کرد.`,
    type: 'enrollment' as NotificationType,
  }),

  // ──────────────── 📄 مقالات ────────────────
  
  articlePublished: (articleTitle: string) => ({
    title: '📰 مقاله جدید منتشر شد!',
    body: `مقاله "${articleTitle}" رو از دست ندید! یه مطلب جذاب و خواندنی 🧐`,
    type: 'course' as NotificationType,
  }),

  // ──────────────── 🏫 کلاس‌های حضوری ────────────────
  
  workshopEnrolled: (workshopTitle: string) => ({
    title: '✅ ثبت‌نام شما تایید شد!',
    body: `به کلاس "${workshopTitle}" خوش اومدید. منتظر اطلاعات تکمیلی باشید 📌`,
    type: 'workshop' as NotificationType,
  }),
  
  workshopEnrollmentConfirmed: (workshopTitle: string) => ({
    title: '🎉 ثبت‌نام شما نهایی شد!',
    body: `ثبت‌نام شما در کلاس "${workshopTitle}" تایید شد. به زودی جزئیات براتون ارسال میشه 📩`,
    type: 'workshop' as NotificationType,
  }),
  
  workshopReminder: (workshopTitle: string, days: number) => ({
    title: '⏰ یادآوری کلاس',
    body: `فقط ${days} روز تا شروع کلاس "${workshopTitle}" مونده! آماده‌اید؟ 💪`,
    type: 'workshop' as NotificationType,
  }),
  
  workshopCancelled: (workshopTitle: string) => ({
    title: '⚠️ لغو کلاس',
    body: `متاسفانه کلاس "${workshopTitle}" لغو شد. در صورت نیاز با پشتیبانی تماس بگیرید 🙏`,
    type: 'workshop' as NotificationType,
  }),
  
  workshopRescheduled: (workshopTitle: string, newDate: string) => ({
    title: '📅 تغییر زمان کلاس',
    body: `زمان کلاس "${workshopTitle}" به ${newDate} تغییر کرد. تقویمتون رو چک کنید! 📌`,
    type: 'workshop' as NotificationType,
  }),

  // ──────────────── 💬 نظرات ────────────────
  
  commentCreated: () => ({
    title: '💬 نظر جدید ثبت شد',
    body: 'نظر جدیدی ثبت شده. منتظر تایید ادمین باشید 📝',
    type: 'comment' as NotificationType,
  }),
  
  commentApproved: () => ({
    title: '✅ نظر شما تایید شد!',
    body: 'نظر شما توی سایت قرار گرفت. ممنون از مشارکتتون 🌸',
    type: 'comment' as NotificationType,
  }),
  
  commentReplied: () => ({
    title: '💬 پاسخ به نظر شما',
    body: 'یه پاسخ جدید به نظر شما اومده. برید ببینید! 👀',
    type: 'comment' as NotificationType,
  }),

  // ──────────────── 📦 اشتراک‌ها ────────────────
  
  subscriptionActivated: (planName: string) => ({
    title: '🎉 اشتراک شما فعال شد!',
    body: `اشتراک "${planName}" با موفقیت فعال شد. از امکانات ویژه لذت ببرید! 🚀`,
    type: 'subscription' as NotificationType,
  }),
  
  subscriptionRenewed: (planName: string) => ({
    title: '🔄 تمدید اشتراک',
    body: `اشتراک "${planName}" شما تمدید شد. ممنون که با ما هستید ❤️`,
    type: 'subscription' as NotificationType,
  }),
  
  subscriptionExpiringSoon: (planName: string, days: number) => ({
    title: '⏰ اشتراک شما داره تموم میشه',
    body: `اشتراک "${planName}" فقط ${days} روز دیگه اعتبار داره. تمدیدش کنید تا از امکانات ویژه جا نمونه! 😊`,
    type: 'subscription' as NotificationType,
  }),
  
  subscriptionExpired: (planName: string) => ({
    title: '⏳ اشتراک شما منقضی شد',
    body: `اشتراک "${planName}" به پایان رسید. اما نگران نباشید، می‌تونید دوباره فعالش کنید! 🌟`,
    type: 'subscription' as NotificationType,
  }),

  // ──────────────── 👤 سیستمی ────────────────
  
  welcome: (name: string) => ({
    title: '🎊 خوش اومدید!',
    body: `${name} جان، به خانواده ما خوش اومدید! امیدواریم روزهای خوبی رو کنار هم بگذرونیم 🌻`,
    type: 'system' as NotificationType,
  }),
  
  roleChanged: (role: string) => ({
    title: '📌 تغییر نقش کاربری',
    body: `نقش شما به "${role === 'instructor' ? 'مدرس' : role === 'admin' ? 'مدیر' : 'دانشجو'}" تغییر کرد.`,
    type: 'system' as NotificationType,
  }),

  // ──────────────── 👨‍🏫 به مدرس ────────────────
  
  newStudentEnrollment: (courseTitle: string, studentName: string) => ({
    title: '👤 ثبت‌نام جدید',
    body: `${studentName} در دوره "${courseTitle}" ثبت‌نام کرد.`,
    type: 'enrollment' as NotificationType,
  }),

  // ──────────────── 🛒 به ادمین ────────────────
  
  newOrderForAdmin: (orderId: string, userName: string) => ({
    title: '🛒 سفارش جدید',
    body: `${userName} یک سفارش جدید ثبت کرد (${orderId.slice(0, 8)}). برید بررسی کنید! 📋`,
    type: 'order' as NotificationType,
  }),

  couponUsedForAdmin: (code: string, userName: string) => ({
    title: '🎁 استفاده از کوپن',
    body: `${userName} از کد ${code} استفاده کرد.`,
    type: 'coupon' as NotificationType,
  }),
};