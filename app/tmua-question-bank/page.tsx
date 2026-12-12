import { BankEntry } from '../_components/tour/PortalTour';

import QuestionBank from './QuestionBank';
export const metadata = { title: 'TMUA Question Bank · Thriving Scholars' };
export default function TMUAQuestionBankPage() { return <BankEntry exam="tmua"><QuestionBank /></BankEntry>; }
