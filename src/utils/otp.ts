import { randomInt } from 'node:crypto';

export function generateOTP(): string {
    return randomInt(100000, 999999).toString();
}

export function getOTPExpiry(): Date {
    return new Date(Date.now() + 2 * 60 * 1000);
}

export async function sendSMS(phone: string, code: string, name: string): Promise<void> {
    const response = await fetch('http://ippanel.com/api/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            op: 'pattern',
            user: process.env.SMS_USERNAME,
            pass: process.env.SMS_PASSWORD,
            fromNum: process.env.SMS_FROM || '3000505',
            toNum: phone,
            patternCode: process.env.SMS_PATTERN_CODE,
            inputData: [{ 'verification-code': code, name }],
        }),
    });

    const body = await response.json();
    console.log('SMS sent:', body);
}