import axios from 'axios';

interface TorobPayConfig {
  baseURL: string;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  callbackUrl?: string;
}

// ── تایپ‌های مخصوص ترب‌پی ──
export interface TorobPayCreateParams {
  amount: number;
  discountAmount?: number;
  externalSourceAmount?: number;
  mobile: string;
  paymentMethodTypeDto: 'ONLINE_CREDIT';
  returnURL: string;
  transactionId: string;
  cartList: {
    cartId: string;
    totalAmount: number;
    taxAmount: number;
    shippingAmount: number;
    isTaxIncluded: boolean;
    isShipmentIncluded: boolean;
    cartItems: {
      id: string;
      name: string;
      count: number;
      amount: number;
      category: string;
      commissionType: number;
    }[];
  }[];
  address?: string;
  postalCode?: string;
  customer_full_name: string;
  city?: string;
  province?: string;
  registration_phone_number: string;
}

export interface TorobPayCreateResult {
  successful: boolean;
  response?: {
    paymentToken: string;
    paymentPageUrl: string;
  };
  error?: {
    code: number;
    message: string;
    userMessage?: string;
  };
}

export interface TorobPayVerifyParams {
  paymentToken: string;
}

export interface TorobPayVerifyResult {
  successful: boolean;
  response?: {
    transactionId: string;
  };
  error?: {
    code: number;
    message: string;
    userMessage?: string;
  };
}

export class TorobPayProvider {
  private baseURL: string;
  private clientId: string;
  private clientSecret: string;
  private username: string;
  private password: string;
  private accessToken: string | null = null;
  private tokenExpiry: number | null = null;

  constructor(config: TorobPayConfig) {
    this.baseURL = config.baseURL;
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.username = config.username;
    this.password = config.password;
  }

  // ── احراز هویت ──
  private async authenticate(): Promise<string> {
    const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

    try {
      const response = await axios.post(
        `${this.baseURL}/api/online/v1/oauth/token`,
        {
          username: this.username,
          password: this.password,
        },
        {
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
        }
      );

      // ── بررسی خطای منطقی ترب‌پی ──
      if (response.data?.successful === false) {
        throw new Error(
          response.data.error?.message || 'TorobPay authentication failed'
        );
      }

      const accessToken = response.data?.access_token;

      if (accessToken) {
        this.accessToken = accessToken;
        // توکن طبق داکیومنت یک ساعت معتبره؛ 55 دقیقه می‌ذاریم که قبل از انقضا renew بشه
        this.tokenExpiry = Date.now() + 55 * 60 * 1000;
        return accessToken;
      }

      throw new Error('No access token in response');
    } catch (error: any) {
      console.error('❌ TorobPay auth error:', error.response?.data || error.message);
      throw new Error(
        error.response?.data?.error?.message || 'خطا در ارتباط با درگاه ترب‌پی'
      );
    }
  }

  private async getAccessToken(): Promise<string> {
    if (!this.accessToken || Date.now() > (this.tokenExpiry || 0)) {
      await this.authenticate();
    }
    return this.accessToken!;
  }

  // ── بررسی صلاحیت ──
  async checkEligibility(amount: number): Promise<any> {
    try {
      const token = await this.getAccessToken();
      const response = await axios.get(
        `${this.baseURL}/api/online/offer/v1/eligible`,
        {
          params: { amount },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      return response.data;
    } catch (error: any) {
      console.error('❌ Eligibility error:', error.response?.data || error.message);
      return {
        successful: false,
        error: {
          code: error.response?.data?.error?.code || error.response?.status || 500,
          message: error.response?.data?.error?.message || 'خطا در بررسی صلاحیت',
          userMessage: error.response?.data?.error?.user_message,
        },
      };
    }
  }

  // ── ایجاد پرداخت ──
  async createPayment(params: TorobPayCreateParams): Promise<TorobPayCreateResult> {
    try {
      const token = await this.getAccessToken();

      const response = await axios.post(
        `${this.baseURL}/api/online/payment/v1/token`,
        params,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.successful === false) {
        return {
          successful: false,
          error: {
            code: response.data.error?.code || 500,
            message: response.data.error?.message || 'خطا در ایجاد پرداخت',
            userMessage: response.data.error?.user_message,
          },
        };
      }

      return {
        successful: true,
        response: {
          paymentToken: response.data.response?.paymentToken,
          paymentPageUrl: response.data.response?.paymentPageUrl,
        },
      };
    } catch (error: any) {
      console.error('❌ Create payment error:', error.response?.data || error.message);
      return {
        successful: false,
        error: {
          code: error.response?.data?.error?.code || error.response?.status || 500,
          message: error.response?.data?.error?.message || 'خطا در ایجاد پرداخت',
          userMessage: error.response?.data?.error?.user_message,
        },
      };
    }
  }

  // ── تایید پرداخت ──
  async verifyPayment(params: TorobPayVerifyParams): Promise<TorobPayVerifyResult> {
    try {
      const token = await this.getAccessToken();

      const response = await axios.post(
        `${this.baseURL}/api/online/payment/v1/verify`,
        params,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.successful === false) {
        return {
          successful: false,
          error: {
            code: response.data.error?.code || 500,
            message: response.data.error?.message || 'خطا در تایید پرداخت',
            userMessage: response.data.error?.user_message,
          },
        };
      }

      return {
        successful: true,
        response: {
          transactionId: response.data.response?.transactionId,
        },
      };
    } catch (error: any) {
      console.error('❌ Verify error:', error.response?.data || error.message);
      return {
        successful: false,
        error: {
          code: error.response?.data?.error?.code || error.response?.status || 500,
          message: error.response?.data?.error?.message || 'خطا در تایید پرداخت',
          userMessage: error.response?.data?.error?.user_message,
        },
      };
    }
  }

  // ── تسویه ──
  async settlePayment(paymentToken: string): Promise<any> {
    try {
      const token = await this.getAccessToken();

      const response = await axios.post(
        `${this.baseURL}/api/online/payment/v1/settle`,
        { paymentToken },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return response.data;
    } catch (error: any) {
      console.error('❌ Settle error:', error.response?.data || error.message);
      return {
        successful: false,
        error: {
          code: error.response?.data?.error?.code || error.response?.status || 500,
          message: error.response?.data?.error?.message || 'خطا در تسویه',
        },
      };
    }
  }

  // ── لغو پرداخت ──
  async cancelPayment(paymentToken: string): Promise<any> {
    try {
      const token = await this.getAccessToken();

      const response = await axios.post(
        `${this.baseURL}/api/online/payment/v1/cancel`,
        { paymentToken },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return response.data;
    } catch (error: any) {
      console.error('❌ Cancel error:', error.response?.data || error.message);
      return {
        successful: false,
        error: {
          code: error.response?.data?.error?.code || error.response?.status || 500,
          message: error.response?.data?.error?.message || 'خطا در لغو پرداخت',
        },
      };
    }
  }

  // ── بررسی وضعیت ──
  async getPaymentStatus(paymentToken: string): Promise<any> {
    try {
      const token = await this.getAccessToken();

      const response = await axios.get(
        `${this.baseURL}/api/online/payment/v1/status`,
        {
          params: { paymentToken },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      return response.data;
    } catch (error: any) {
      console.error('❌ Status error:', error.response?.data || error.message);
      return {
        successful: false,
        error: {
          code: error.response?.data?.error?.code || error.response?.status || 500,
          message: error.response?.data?.error?.message || 'خطا در دریافت وضعیت',
        },
      };
    }
  }
}