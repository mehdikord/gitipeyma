import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDigits, validateFullName, validatePhoneNumber, validateMessage } from './validation';
import { calculateCurrencyConversion, rateTable } from './currency';
import { serviceRequestSubmitSchema } from '../modules/serviceRequests/schema';
import { answerText, checkAnswer, PublicFormField, RequestAnswer } from '../modules/serviceForms/fields';
import { serviceRequestWhatsappLink, serviceRequestWhatsappText } from '../modules/serviceRequests/whatsapp';
import { consultationSubmitSchema } from '../modules/consultations/schema';
import { adminPhone, fieldErrors } from '../lib/validation';
import { Office, officeStatus, telHref } from './contact';

test('normalizeDigits converts Persian and Arabic digits to ASCII digits', () => {
  assert.equal(normalizeDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(normalizeDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(normalizeDigits(' ۰۹۱۲-۳۴۵-۶۷۸۹ '), '0912-345-6789');
});

test('validateFullName handles valid and invalid names', () => {
  assert.equal(validateFullName('علی رضایی').isValid, true);
  assert.equal(validateFullName('Reza Ahmadi').isValid, true);
  assert.equal(validateFullName('س').isValid, false);
  assert.equal(validateFullName('').isValid, false);
  assert.equal(validateFullName('123456').isValid, false);
});

test('validatePhoneNumber validates Iranian, Turkish, and international formats', () => {
  // Iranian
  assert.equal(validatePhoneNumber('09123456789').isValid, true);
  assert.equal(validatePhoneNumber('۰۹۱۲۳۴۵۶۷۸۹').isValid, true);
  assert.equal(validatePhoneNumber('+989123456789').isValid, true);

  // Turkish
  assert.equal(validatePhoneNumber('+905321234567').isValid, true);
  assert.equal(validatePhoneNumber('05321234567').isValid, true);

  // Invalid
  assert.equal(validatePhoneNumber('12345').isValid, false);
  assert.equal(validatePhoneNumber('').isValid, false);
});

test('validateMessage respects isRequired flag', () => {
  assert.equal(validateMessage('', false).isValid, true);
  assert.equal(validateMessage('', true).isValid, false);
  assert.equal(validateMessage('درخواست اطلاعات', true).isValid, true);
  assert.equal(validateMessage('سلام', true).isValid, false); // too short
});

test('calculateCurrencyConversion calculates accurate transfer estimates', () => {
  // Convert 26,000,000 Tomans to TRY (rate 2600)
  const rates = rateTable([{ code: 'TRY', name: 'لیر ترکیه', symbol: '₺', rateToToman: 2600, flag: '' }]);
  const result = calculateCurrencyConversion(26000000, 'TOMAN', 'TRY', rates);
  assert.notEqual(result, null);
  if (result) {
    assert.equal(result.estimatedAmount, 10000);
    assert.equal(result.feePercentage, 1);
    assert.equal(result.feeAmount, 100);
    assert.equal(result.finalReceiveAmount, 9900);
  }

  // Invalid currency returns null
  assert.equal(calculateCurrencyConversion(100, 'ABC', 'XYZ', rates), null);

  // The fee comes from the admin panel
  assert.equal(calculateCurrencyConversion(26000000, 'TOMAN', 'TRY', rates, 2)?.finalReceiveAmount, 9800);
});

test('a service request carries the name, the phone with Latin digits, and the answers to its own form', () => {
  const parsed = serviceRequestSubmitSchema().safeParse({ serviceId: '3', name: ' علی احمدی ', phone: '۰۹۱۲ ۳۴۵ ۶۷۸۹', answers: { '7': 'هوایی', '8': ['a', 'b'], '9': true } });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.deepEqual(parsed.data, { serviceId: 3, name: 'علی احمدی', phone: '09123456789', answers: { '7': 'هوایی', '8': ['a', 'b'], '9': true } });
  }
  assert.deepEqual(serviceRequestSubmitSchema().safeParse({ serviceId: 3, name: 'علی احمدی', phone: '09123456789' }).data?.answers, {});

  const invalid = serviceRequestSubmitSchema().safeParse({ serviceId: 0, name: 'ع', phone: '123' });
  assert.equal(invalid.success, false);
  if (!invalid.success) {
    assert.deepEqual(Object.keys(fieldErrors(invalid.error)).sort(), ['name', 'phone', 'serviceId']);
  }
});

const question = (patch: Partial<PublicFormField>): PublicFormField => ({ id: 1, type: 'text', label: 'Q', help: null, required: false, multiple: false, multiline: false, options: [], ...patch });

test('each kind of question checks its answer the same way in the browser and on the server', () => {
  // Text: trimmed, empty is null unless required, length capped
  assert.deepEqual(checkAnswer(question({}), '  hi  ', 'en'), { value: 'hi' });
  assert.deepEqual(checkAnswer(question({}), '   ', 'en'), { value: null });
  assert.equal(checkAnswer(question({ required: true }), '', 'fa').error, 'این مورد را تکمیل کنید.');
  assert.ok(checkAnswer(question({}), 'x'.repeat(256), 'en').error);
  assert.equal(checkAnswer(question({ multiline: true }), 'x'.repeat(256), 'en').error, undefined);

  // Numbers in any digits; Turkish uses a decimal comma
  assert.deepEqual(checkAnswer(question({ type: 'number' }), '۱۲٬۵۰۰٫۵', 'fa'), { value: 12500.5 });
  assert.deepEqual(checkAnswer(question({ type: 'number' }), '12,500.5', 'en'), { value: 12500.5 });
  assert.deepEqual(checkAnswer(question({ type: 'number' }), '12.500,5', 'tr'), { value: 12500.5 });
  assert.ok(checkAnswer(question({ type: 'number' }), '12kg', 'en').error);

  // Choices must be among the options; single takes one, multiple a list
  const options = [{ value: 'air', label: 'Air' }, { value: 'sea', label: 'Sea' }];
  assert.deepEqual(checkAnswer(question({ type: 'select', options }), 'sea', 'en'), { value: 'sea' });
  assert.ok(checkAnswer(question({ type: 'select', options }), 'road', 'en').error);
  assert.ok(checkAnswer(question({ type: 'select', options }), ['air', 'sea'], 'en').error);
  assert.equal(checkAnswer(question({ type: 'select', options, required: true }), '', 'en').error, 'Please choose one of the options.');
  assert.deepEqual(checkAnswer(question({ type: 'select', options, multiple: true }), ['sea', 'air', 'sea'], 'en'), { value: ['sea', 'air'] });
  assert.equal(checkAnswer(question({ type: 'select', options, multiple: true, required: true }), [], 'tr').error, 'Lütfen en az bir seçenek seçin.');

  // A required checkbox must be ticked
  assert.deepEqual(checkAnswer(question({ type: 'checkbox' }), false, 'en'), { value: false });
  assert.ok(checkAnswer(question({ type: 'checkbox', required: true }), false, 'en').error);
});

test('the panel reads each answer as one line in Persian', () => {
  assert.equal(answerText({ fieldId: 1, type: 'checkbox', label: {}, value: true }), 'بله');
  assert.equal(answerText({ fieldId: 1, type: 'checkbox', label: {}, value: false }), 'خیر');
  assert.equal(answerText({ fieldId: 1, type: 'number', label: {}, value: 1500 }), '۱٬۵۰۰');
  assert.equal(answerText({ fieldId: 1, type: 'text', label: {}, value: null }), '—');
  const options = [{ value: 'air', label: { fa: 'هوایی', en: 'Air' } }, { value: 'sea', label: { en: 'Sea' } }];
  assert.equal(answerText({ fieldId: 1, type: 'select', label: {}, value: ['air', 'sea', 'gone'], options }), 'هوایی، Sea، gone');
});

test('a service request WhatsApp message is Persian, names the service, and lists only the filled answers', () => {
  const answers: RequestAnswer[] = [
    { fieldId: 1, type: 'text', label: { fa: 'مقصد', en: 'Destination' }, value: 'استانبول' },
    { fieldId: 2, type: 'text', label: { fa: 'توضیحات', en: 'Notes' }, value: null },
    { fieldId: 3, type: 'select', label: { fa: 'نوع بار', en: 'Cargo type' }, value: ['air', 'sea'], options: [{ value: 'air', label: { fa: 'هوایی', en: 'Air' } }, { value: 'sea', label: { fa: 'دریایی', en: 'Sea' } }] },
    { fieldId: 4, type: 'checkbox', label: { fa: 'بیمه', en: 'Insurance' }, value: false },
    { fieldId: 5, type: 'number', label: { fa: 'وزن', en: 'Weight' }, value: 1500 },
    { fieldId: 6, type: 'select', label: { fa: 'روش ارسال', en: 'Shipping' }, value: null },
  ];
  const text = serviceRequestWhatsappText({ serviceTitle: 'ارسال بار و خدمات پستی اکسپرس', name: 'علی احمدی', phone: '09123456789', answers });
  assert.equal(
    text,
    [
      'باسلام',
      'درخواست خدمات : ارسال بار و خدمات پستی اکسپرس',
      'نام : علی احمدی',
      'شماره : 09123456789',
      'مقصد : استانبول',
      'نوع بار : هوایی، دریایی',
      'بیمه : خیر',
      'وزن : ۱٬۵۰۰',
    ].join('\n'),
  );
  assert.equal(serviceRequestWhatsappLink('905367008090', text), `https://wa.me/905367008090?text=${encodeURIComponent(text)}`);
});

test('a consultation without a service is general guidance, and needs a message', () => {
  const visitor = { name: 'سارا رضایی', phone: '+905321234567' };
  const general = consultationSubmitSchema().safeParse({ serviceId: '', ...visitor, message: 'برای اقامت ترکیه مشاوره می‌خواهم.' });
  assert.equal(general.success, true);
  if (general.success) assert.equal(general.data.serviceId, null);

  assert.equal(consultationSubmitSchema().safeParse({ serviceId: null, ...visitor, message: '' }).success, false);
  assert.equal(consultationSubmitSchema().safeParse({ serviceId: null, ...visitor, message: 'کوتاه' }).success, false);
});

test('admin logins are Iranian mobile numbers, whatever digits they were typed in', () => {
  assert.equal(adminPhone.parse('۰۹۱۲۰۰۰۰۰۰۰'), '09120000000');
  assert.equal(adminPhone.safeParse('9120000000').success, false);
});

test('telHref dials Latin digits from any written form', () => {
  assert.equal(telHref('۰۲۱-۴۴۶۶۸۰۸۰'), 'tel:02144668080');
  assert.equal(telHref('+90 (212) 588 40 40'), 'tel:+902125884040');
});

test('officeStatus follows each office\'s local hours and closed days', () => {
  const istanbul = { schedule: { timeZone: 'Europe/Istanbul', openHour: 8, closeHour: 22, closedWeekdays: [1] } } as Office;
  assert.equal(officeStatus(istanbul, new Date('2026-11-04T09:00:00Z')).isOpen, true); // Wednesday 12:00
  assert.equal(officeStatus(istanbul, new Date('2026-11-02T09:00:00Z')).isOpen, false); // Monday, closed
  assert.equal(officeStatus(istanbul, new Date('2026-11-01T20:00:00Z')).text, 'در روز کاری بعدی باز می‌شود'); // Sunday night, Monday closed
  assert.equal(officeStatus(istanbul, new Date('2026-11-03T03:00:00Z')).text, 'ساعت ۰۸:۰۰ باز می‌شود'); // Tuesday 06:00
});

test('officeStatus speaks the page\'s language', () => {
  const istanbul = { schedule: { timeZone: 'Europe/Istanbul', openHour: 8, closeHour: 22, closedWeekdays: [1] } } as Office;
  assert.equal(officeStatus(istanbul, new Date('2026-11-04T09:00:00Z'), 'en').text, 'Open until 22:00');
  assert.equal(officeStatus(istanbul, new Date('2026-11-03T03:00:00Z'), 'tr').text, '08:00 itibarıyla açık');
  assert.equal(officeStatus(istanbul, new Date('2026-11-02T09:00:00Z'), 'en').text, 'Closed today; opens tomorrow at 08:00');
});
