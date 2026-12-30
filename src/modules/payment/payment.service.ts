import { ZarinpalProvider } from '../../providers/zarinpal.provider.js';
import { TorobPayProvider } from '../../providers/torobpay.provider.js';
import type {
  PaymentMethod,
  CreatePaymentParams,
  CreatePaymentResult,
  VerifyPaymentParams,
  VerifyPaymentResult,
  PaymentProvider
} from './types.js';
import type { ZarinpalCreateParams, ZarinpalVerifyParams } from '../../providers/zarinpal.provider.js';
import type { TorobPayCreateParams, TorobPayVerifyParams } from '../../providers/torobpay.provider.js';

export class PaymentService {
  private providers: Map<PaymentMethod, PaymentProvider> = new Map();

  constructor() {
    this.providers.set('zarinpal', new ZarinpalProvider({
      merchantId: process.env.ZARINPAL_MERCHANT_ID!,
      apiBaseUrl: process.env.ZARINPAL_API_BASE_URL,
      apiVerifyUrl: process.env.ZARINPAL_API_VERIFY,
      paymentUrl: process.env.ZARINPAL_PAYMENT_URL,
      callbackUrl: process.env.ZARINPAL_CALLBACK_URL
    }));

    this.providers.set('torobpay', new TorobPayProvider({
      baseURL: process.env.TOROBPAY_BASE_URL || 'https://cpg.torobpay.com',
      clientId: process.env.TOROBPAY_CLIENT_ID!,
      clientSecret: process.env.TOROBPAY_CLIENT_SECRET!,
      username: process.env.TOROBPAY_USERNAME!,
      password: process.env.TOROBPAY_PASSWORD!,
      callbackUrl: process.env.TOROBPAY_CALLBACK_URL
    }));
  }

  private getProvider(method: PaymentMethod): PaymentProvider {
    const provider = this.providers.get(method);
    if (!provider) {
      throw new Error(`Payment provider "${method}" not found`);
    }
    return provider;
  }

  // ── ایجاد پرداخت ──
  async createPayment(
    method: PaymentMethod,
    params: CreatePaymentParams
  ): Promise<CreatePaymentResult> {
    const provider = this.getProvider(method);

    // ── ZarinPal ──
    if (method === 'zarinpal') {
      const zarinpalProvider = provider as ZarinpalProvider;
      const result = await zarinpalProvider.createPayment({
        amount: params.amount,
        mobile: params.mobile,
        description: params.description,
        callbackUrl: params.returnURL,
      } as ZarinpalCreateParams);

      return {
        successful: result.successful,
        data: result.successful ? {
          authority: result.data?.authority,
          paymentUrl: result.data?.paymentUrl || '',
        } : undefined,
        error: result.error,
      };
    }

    // ── TorobPay ──
    if (method === 'torobpay') {
      // ✅ موبایل برای ترب‌پی اجباری است
      if (!params.mobile) {
        return {
          successful: false,
          error: {
            code: 400,
            message: 'شماره موبایل برای پرداخت ترب‌پی الزامی است',
          },
        };
      }

      const torobpayProvider = provider as TorobPayProvider;

      // ── ساخت cartList ──
      const cartList = params.cartList || [{
        cartId: `ORDER-${params.orderId}`,
        totalAmount: params.amount,
        taxAmount: 0,
        shippingAmount: 0,
        isTaxIncluded: false,
        isShipmentIncluded: true,
        cartItems: [{
          id: params.orderId,
          name: params.description,
          count: 1,
          amount: params.amount,
          category: 'order',
          commissionType: 0,
        }],
      }];

      const result = await torobpayProvider.createPayment({
        amount: params.amount,
        mobile: params.mobile,
        returnURL: params.returnURL,
        transactionId: params.transactionId || `ORDER-${params.orderId}-${Date.now()}`,
        customer_full_name: params.customerFullName || 'کاربر',
        address: params.address || '',
        postalCode: params.postalCode || '',
        cartList: cartList,
        registration_phone_number: params.mobile,
        paymentMethodTypeDto: 'ONLINE_CREDIT',
      } as TorobPayCreateParams);

      return {
        successful: result.successful,
        data: result.successful ? {
          paymentToken: result.response?.paymentToken,
          paymentUrl: result.response?.paymentPageUrl || '',
          transactionId: result.response?.paymentToken,
        } : undefined,
        error: result.error,
      };
    }

    throw new Error(`Unsupported payment method: ${method}`);
  }

  // ── تایید پرداخت ──
  async verifyPayment(
    method: PaymentMethod,
    params: VerifyPaymentParams
  ): Promise<VerifyPaymentResult> {
    const provider = this.getProvider(method);

    // ── ZarinPal ──
    if (method === 'zarinpal') {
      if (!params.authority) {
        return {
          successful: false,
          error: { code: 400, message: 'authority required for ZarinPal verify' },
        };
      }

      const zarinpalProvider = provider as ZarinpalProvider;
      const result = await zarinpalProvider.verifyPayment({
        amount: params.amount,
        authority: params.authority,
      } as ZarinpalVerifyParams);

      return {
        successful: result.successful,
        data: result.successful ? {
          refId: result.data?.refId || '',
          cardPan: result.data?.cardPan,
        } : undefined,
        error: result.error,
      };
    }

    // ── TorobPay ──
    if (method === 'torobpay') {
      if (!params.paymentToken) {
        return {
          successful: false,
          error: { code: 400, message: 'paymentToken required for TorobPay verify' },
        };
      }

      const torobpayProvider = provider as TorobPayProvider;
      const result = await torobpayProvider.verifyPayment({
        paymentToken: params.paymentToken,
      } as TorobPayVerifyParams);

      return {
        successful: result.successful,
        data: result.successful ? {
          refId: result.response?.transactionId || '',
          transactionId: result.response?.transactionId,
        } : undefined,
        error: result.error,
      };
    }

    throw new Error(`Unsupported payment method: ${method}`);
  }

  // ── تسویه (فقط ترب‌پی) ──
  async settlePayment(method: 'torobpay', paymentToken: string): Promise<any> {
    const provider = this.getProvider(method);
    if (!provider.settlePayment) {
      throw new Error(`Settle not supported for ${method}`);
    }
    return provider.settlePayment(paymentToken);
  }

  // ── بررسی صلاحیت (فقط ترب‌پی) ──
  async checkEligibility(method: 'torobpay', amount: number): Promise<any> {
    const provider = this.getProvider(method);
    if (!provider.checkEligibility) {
      throw new Error(`Check eligibility not supported for ${method}`);
    }
    return provider.checkEligibility(amount);
  }
}