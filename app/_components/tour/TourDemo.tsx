import {
  Bookmark, BookOpen, ChevronDown, CircleAlert, Clock3, Eraser, ImagePlus,
  Laptop, Lightbulb, PenLine, QrCode, Search, Smartphone, Sparkles, Undo2,
} from 'lucide-react';
import s from './TourDemo.module.css';

type Props = {
  exam: 'tmua' | 'esat';
  scene: 'filters' | 'tools' | 'ai' | 'working' | 'photo' | 'feedback';
};

const samples = {
  tmua: {
    topic: 'Algebra', subtopic: 'Quadratics',
    prompt: 'Which set contains all real solutions of x² = 3x?',
    choices: ['{0}', '{3}', '{0, 3}', '{−3, 0}'],
    work: 'x squared equals three x. Dividing by x gives x equals three.',
    mistake: 'Dividing by x loses a solution.',
    correction: 'Factor instead. From x(x − 3) = 0, either x = 0 or x = 3.',
  },
  esat: {
    topic: 'Motion', subtopic: 'Speed',
    prompt: 'A cyclist travels 120 m in 2 minutes. What is the average speed in m/s?',
    choices: ['1 m/s', '2 m/s', '60 m/s', '240 m/s'],
    work: 'Speed equals 120 divided by 2, giving 60 metres per second.',
    mistake: 'The time is in minutes.',
    correction: 'Convert 2 minutes to 120 seconds. The speed is 120 m ÷ 120 s = 1 m/s.',
  },
};

function Filters({ exam }: Pick<Props, 'exam'>) {
  const { topic, subtopic } = samples[exam];
  const fields = [['Topic', topic], ['Subtopic', subtopic], ['Difficulty', 'Level 1'], ['Progress', 'Not attempted']];
  return <div data-tour-demo className={s.filters}>
    {fields.map(([label, value]) => <div key={label}>
      {label}
      <span className={label === 'Progress' ? s.selected : undefined}>{value}<ChevronDown size={14} /></span>
    </div>)}
    <div>Search<span><Search size={14} />{exam === 'tmua' ? 'Search topics or skills…' : 'Topic, skill or question ID'}</span></div>
  </div>;
}

function Question({ exam, scene }: Props) {
  const { prompt, choices } = samples[exam];
  return <div className={s.question} data-tour-demo={scene === 'tools' || undefined}>
    <div className={s.stem}>
      <strong>Sample question</strong>
      <div>{prompt}</div>
      <div className={s.choices}>
        {choices.map((choice, i) => <span key={choice}><b>{'ABCD'[i]}</b>{choice}</span>)}
      </div>
      <span className={s.primary}>Check answer</span>
    </div>
    <div className={s.tools}>
      <div><span>Not attempted</span><Bookmark size={17} /></div>
      <span><BookOpen size={16} />Solution</span>
      <span data-tour-demo={scene === 'ai' || undefined} className={s.selected}><Sparkles size={16} />AI feedback</span>
      <span><Lightbulb size={16} />Hint</span>
      <span><Clock3 size={16} />Show timers</span>
    </div>
  </div>;
}

// Static pen strokes let us mark the precise mistake without starting a notebook.
function Working({ exam, scene }: Props) {
  const reviewed = scene === 'feedback';
  const sample = samples[exam];
  return <div className={s.pad} data-tour-demo>
    <div className={s.padHeading}>
      <strong>{reviewed ? 'Example feedback' : 'Your working'}</strong>
      {!reviewed && <span className={s.selected}><ImagePlus size={16} />Add photo</span>}
    </div>
    <div className={s.paper}>
      {!reviewed && <div className={s.pens}><PenLine size={16} /><Eraser size={16} /><Undo2 size={16} /></div>}
      <svg viewBox="0 0 200 92" role="img" aria-label={sample.work} stroke="#174880" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {exam === 'tmua' ? <>
          <path d="M37 16q8 4 13 17M51 15L36 34 M54 9q10-8 7 0l-8 8 11-1 M77 21l20-1M76 28l19-1 M112 13Q134 6 116 23C136 16 121 43 110 31 M136 15l14 18M151 15l-16 18"/>
          <path d="M16 62l17-1 M25 54v1 M24 69v1 M43 54l13 17 M58 53L41 72 M76 63l24-1 -7-6 M100 62l-7 7 M116 54l12 17 M130 54l-16 18 M141 59h15 M140 66h15 M168 52 Q188 47 172 62 C193 55 176 83 166 70"/>
          {reviewed && <path className={s.correction} d="M11 49Q41 45 65 48L64 78L10 79Z"/>}
        </> : <>
          <path d="M15 19l6 15q5-6 9-17 M40 22l16-1 M39 28l16-1 M68 18l8-7 -4 23 M84 16C92 5 102 13 90 24L81 34L98 32 M111 12C98 12 97 42 109 32C116 24 118 11 111 12 M127 23h17 M136 15v1 M135 30v1 M156 16C164 5 176 12 162 25L153 34L173 32"/>
          <path d="M40 60l15-1 M39 67l15-1 M80 50C64 54 60 80 76 70C86 59 73 56 67 65 M96 51C83 51 81 81 94 71C102 63 104 50 96 51 M114 58l-3 14q13-30 9 0q15-29 11 0 M137 79l16-33 M173 56C156 55 160 62 168 64Q181 70 158 73"/>
          {reviewed && <path className={s.correction} d="M149 6L180 5L179 40L148 41Z"/>}
        </>}
      </svg>
    </div>
    {reviewed ? <div className={s.review}>
      <strong><CircleAlert size={16} />{sample.mistake}</strong>
      {sample.correction}
    </div> : <div className={s.submit}>
      <span>Prefer to type?</span><span className={s.primary}>Submit working</span>
    </div>}
  </div>;
}

function Photo() {
  return <div data-tour-demo className={s.photo}>
    <strong><ImagePlus size={17} />Add a photo</strong>
    <div className={s.uploads}>
      <div>
        <Laptop size={23} />
        <strong>From this device</strong>
        <span className={s.primary}>Choose photo</span>
        <small>JPEG, PNG or WebP</small>
      </div>
      <div>
        <Smartphone size={23} />
        <strong>From your phone</strong>
        <QrCode size={73} strokeWidth={1.4} aria-hidden />
        <small>QR preview only</small>
      </div>
    </div>
  </div>;
}

// No bank, timer, upload or AI handlers are mounted during the demonstration.
export default function TourDemo({ exam, scene }: Props) {
  return <div className={s.demo} data-tour-scene={scene} aria-hidden>
    <div className={s.kicker}>{exam.toUpperCase()} · {exam === 'esat' ? 'Physics' : 'Algebra'} · Example</div>
    {scene === 'filters' && <Filters exam={exam} />}
    {['filters', 'tools', 'ai'].includes(scene) && <Question exam={exam} scene={scene} />}
    {scene === 'photo' && <Photo />}
    {(scene === 'working' || scene === 'feedback') && <Working exam={exam} scene={scene} />}
  </div>;
}
