import QuestionBank from './QuestionBank';

export const metadata = { title: 'ESAT Question Bank · Thriving Scholars' };
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function ESATQuestionBankPage() {
  return <QuestionBank />;
}
