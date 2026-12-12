import '@/src/tmua-studio/studio.css';
import './studio.css';
import ESATStudio from './ESATStudio';

export const metadata = {
  title: 'ESAT Study Studio | Thriving Scholars',
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <ESATStudio />;
}
