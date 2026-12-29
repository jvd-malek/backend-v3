import axios from 'axios';

interface ZarinpalConfig {
  merchantId: string;
  apiBaseUrl?: string;
  apiVerifyUrl?: string;
  paymentUrl?: string;
  callbackUrl?: string;
}

export interface ZarinpalCreateParams {
  amount: number;
  mobile?: string;
  description: string;
  callbackUrl?: string;
}

export interface ZarinpalCreateResult {
  successful: boolean;
  data?: {
    authority: string;
    paymentUrl: string;
  };
  error?: {
    code: number;
    message: string;
  };
}

export interface ZarinpalVerifyParams {
  amount: number;
  authority: string;
}

export interface ZarinpalVerifyResult {
  successful: boolean;
  data?: {
    refId: string;
    cardPan?: string;
    cardHash?: string;
    feeType?: string;
    fee?: number;
  };
  error?: {
    code: number;
    message: string;
  };
}

export class ZarinpalProvider {
  private merchantId: string;
  private apiBaseUrl: string;
  private paymentUrl: string;
  private verifyUrl: string;

  constructor(config: ZarinpalConfig) {
    this.merchantId = config.merchantId;

    // ── مستقیماً از .env یا config استفاده کن ──
    this.apiBaseUrl = config.apiBaseUrl || process.env.ZARINPAL_API_BASE_URL || 'https://payment.zarinpal.com/pg/v4/payment/request.json';
    this.paymentUrl = config.paymentUrl || process.env.ZARINPAL_PAYMENT_URL || 'https://payment.zarinpal.com/pg/StartPay/';
    this.verifyUrl = config.apiVerifyUrl || process.env.ZARINPAL_API_VERIFY || 'https://payment.zarinpal.com/pg/v4/payment/verify.json';
  }

  async createPayment(params: ZarinpalCreateParams): Promise<ZarinpalCreateResult> {
    try {
      const callbackUrl = params.callbackUrl || process.env.ZARINPAL_CALLBACK_URL;

      if (!callbackUrl) {
        throw new Error('ZARINPAL_CALLBACK_URL is not set');
      }

      console.log('📤 ZarinPal Request:', {
        merchant_id: this.merchantId,
        amount: params.amount,
        description: params.description,
        callback_url: callbackUrl,
      });

      const response = await axios.post(
        this.apiBaseUrl,
        {
          merchant_id: this.merchantId,
          amount: params.amount,
          description: params.description,
          callback_url: callbackUrl,
          metadata: {
            mobile: params.mobile || '',
          },
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('📥 ZarinPal Response:', response.data);

      if (response.data.data?.authority) {
        return {
          successful: true,
          data: {
            authority: response.data.data.authority,
            paymentUrl: `${this.paymentUrl}${response.data.data.authority}`,
          },
        };
      }

      return {
        successful: false,
        error: {
          code: response.data.errors?.code || 500,
          message: response.data.errors?.message || 'خطا در ایجاد پرداخت زرین‌پال',
        },
      };

    } catch (error: any) {
      console.error('❌ ZarinPal create payment error:', error.response?.data || error.message);

      return {
        successful: false,
        error: {
          code: error.response?.status || 500,
          message: error.response?.data?.errors?.message || 'خطا در ارتباط با زرین‌پال',
        },
      };
    }
  }

  async verifyPayment(params: ZarinpalVerifyParams): Promise<ZarinpalVerifyResult> {
    try {
      console.log('📤 ZarinPal Verify Request:', {
        merchant_id: this.merchantId,
        amount: params.amount,
        authority: params.authority,
      });

      const response = await axios.post(
        this.verifyUrl,
        {
          merchant_id: this.merchantId,
          amount: params.amount,
          authority: params.authority,
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('📥 ZarinPal Verify Response:', response.data);

      if (response.data.data?.code === 100 || response.data.data?.code === 101) {
        return {
          successful: true,
          data: {
            refId: String(response.data.data.ref_id || ''),
            cardPan: response.data.data.card_pan,
            cardHash: response.data.data.card_hash,
            feeType: response.data.data.fee_type,
            fee: response.data.data.fee,
          },
        };
      }

      return {
        successful: false,
        error: {
          code: response.data.errors?.code || response.data.data?.code || 500,
          message: response.data.errors?.message || 'خطا در تایید پرداخت زرین‌پال',
        },
      };

    } catch (error: any) {
      console.error('❌ ZarinPal verify error:', error.response?.data || error.message);

      return {
        successful: false,
        error: {
          code: error.response?.status || 500,
          message: error.response?.data?.errors?.message || 'خطا در ارتباط با زرین‌پال',
        },
      };
    }
  }
}