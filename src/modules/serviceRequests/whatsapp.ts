/**
 * The WhatsApp message that follows a service request. It is always in Persian, whichever
 * language the visitor's page is in, because the specialists read Persian.
 */

import { pick } from '../../i18n/translated';
import { answerText, RequestAnswer } from '../serviceForms/fields';

/** Whether a question carries an answer worth writing: a checkbox always has yes or no. */
const isFilled = (answer: RequestAnswer): boolean => {
  if (answer.type === 'checkbox') return true;
  const { value } = answer;
  return Array.isArray(value) ? value.length > 0 : value !== null && value !== '';
};

export function serviceRequestWhatsappText(input: { serviceTitle: string; name: string; phone: string; answers: RequestAnswer[] }): string {
  const lines = ['باسلام', `درخواست خدمات : ${input.serviceTitle}`, `نام : ${input.name}`, `شماره : ${input.phone}`];
  for (const answer of input.answers) {
    if (!isFilled(answer)) continue;
    lines.push(`${pick(answer.label, 'fa')} : ${answerText(answer, 'fa')}`);
  }
  return lines.join('\n');
}

export const serviceRequestWhatsappLink = (number: string, text: string): string => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
