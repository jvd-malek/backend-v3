interface CreatePaymentParams {
    amountInRial: number;
    mobile?: string;
    desc: string;
}

interface CreatePaymentResult {
    authority: string;
    paymentURL: string;
}

interface VerifyPaymentParams {
    amountInRial: number;
    authority: string;
}

interface VerifyPaymentResult {
    data: {
        code: number;
        ref_id: number;
        card_pan: string;
        card_hash: string;
        fee_type: string;
        fee: number;
    };
    errors: {
        code: number;
        message: string;
        validations: any[];
    } | [];
}

export async function createPayment({ amountInRial, mobile, desc }: CreatePaymentParams): Promise<CreatePaymentResult> {
    const res = await fetch(process.env.ZARINPAL_API_BASE_URL!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            merchant_id: process.env.ZARINPAL_MERCHANT_ID,
            amount: amountInRial,
            description: desc,
            callback_url: process.env.ZARINPAL_CALLBACK_URL,
            metadata: { mobile },
        }),
    });

    const data = await res.json() as { data: { authority: string }; errors: { message: string } | [] };

    if (data.data?.authority) {
        return {
            authority: data.data.authority,
            paymentURL: process.env.ZARINPAL_PAYMENT_URL! + data.data.authority,
        };
    }

    const errorMessage = Array.isArray(data.errors) ? 'Payment initiation failed' : data.errors.message;
    throw new Error(errorMessage);
}

export async function verifyPayment({ amountInRial, authority }: VerifyPaymentParams): Promise<VerifyPaymentResult> {
    const res = await fetch(process.env.ZARINPAL_API_VERIFY!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            merchant_id: process.env.ZARINPAL_MERCHANT_ID,
            amount: amountInRial,
            authority,
        }),
    });

    return await res.json() as VerifyPaymentResult;
}