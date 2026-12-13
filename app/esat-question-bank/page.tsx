import { BankEntry } from '../_components/tour/PortalTour';
import QuestionBank from './QuestionBank';

export const metadata = { title: 'ESAT Question Bank · Thriving Scholars' };
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function ESATQuestionBankPage() {
  return <BankEntry exam="esat"><QuestionBank /></BankEntry>;
}
