export type PaymentMethod = 'zarinpal' | 'torobpay';

export type PaymentStatus = 
  | 'pending'
  | 'verifying'
  | 'settling'
  | 'paid'
  | 'failed'
  | 'cancelled';

// ── تایپ‌های مشترک برای استفاده در سرویس و کنترلر ──
export interface CreatePaymentParams {
  amount: number;
  mobile?: string;
  description: string;
  userId: string;
  orderId: string;
  returnURL: string;
  transactionId?: string;
  customerFullName?: string;
  cartList?: any[];
  address?: string;
  postalCode?: string;
}

export interface CreatePaymentResult {
  successful: boolean;
  data?: {
    authority?: string;
    paymentToken?: string;
    paymentUrl: string;
    transactionId?: string;
  };
  error?: {
    code: number;
    message: string;
    userMessage?: string;
  };
}

export interface VerifyPaymentParams {
  authority?: string;
  paymentToken?: string;
  amount: number;
}

export interface VerifyPaymentResult {
  successful: boolean;
  data?: {
    refId: string;
    transactionId?: string;
    cardPan?: string;
  };
  error?: {
    code: number;
    message: string;
  };
}

// ── اینترفیس Provider (همه Providerها باید این رو پیاده‌سازی کنن) ──
export interface PaymentProvider {
  createPayment(params: any): Promise<any>;
  verifyPayment(params: any): Promise<any>;
  settlePayment?(paymentToken: string): Promise<any>;
  checkEligibility?(amount: number): Promise<any>;
}