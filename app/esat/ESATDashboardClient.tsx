"use client";

import ErasableNotepadPopup from "../_components/ErasableNotepadPopup";
import { initialSection, StudyNavigation } from "../dashboard/StudyNavigation";
import React, { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/utils/supabase/browser";
import { isMissingSession, withServiceTimeout, SERVICE_RETRY_MESSAGE } from "@/lib/auth/service-recovery";
import ServiceRetry from "../components/ServiceRetry";
import BankLoading from "../components/BankLoading";
import PastPaperPracticeLink from "../components/PastPaperPracticeLink";
import PracticeAttemptSettings from "../components/PracticeAttemptSettings";
import type { PracticeSettings, StandardTimeEstimate } from "@/lib/practice-settings";
import styles from "../dashboard/dashboard.module.css";
import EsatPredictionStrip from "./EsatPredictionStrip";
import GoodLuckPopup from "../_components/GoodLuckPopup";

import { usePortalTour } from "../_components/tour/PortalTour";
import dynamic from "next/dynamic";
const BankOverview = dynamic(() => import("../esat-question-bank/QuestionBank"), {
  loading: () => <BankLoading exam="esat" />,
});

type EsatProduct = "esat-practice-tests" | "esat-question-bank" | "esat-classes";
type Section = "practice" | "bank" | "classes" | "resources";
type ResourcePdf = {
  title: string;
  description: string;
  href: string;
};

const ESAT_RESOURCE_PDFS: ResourcePdf[] = [
  {
    title: "ESAT Mathematics 1 Formula Sheet",
    description: "Compact formula and revision reference for ESAT Mathematics 1.",
    href: "/esat-resources/esat-mathematics-1-formula-sheet.pdf",
  },
  {
    title: "ESAT Mathematics 2 Formula Sheet",
    description: "Compact formula and revision reference for ESAT Mathematics 2.",
    href: "/esat-resources/esat-mathematics-2-formula-sheet.pdf",
  },
  {
    title: "ESAT Physics Formula Sheet",
    description: "Key Physics formulas and things to remember for ESAT.",
    href: "/esat-resources/esat-physics-formula-sheet.pdf",
  },
  {
    title: "ESAT Chemistry Formula Sheet",
    description: "Key Chemistry formulas and things to remember for ESAT.",
    href: "/esat-resources/esat-chemistry-formula-sheet.pdf",
  },
  {
    title: "ESAT Biology Formula Sheet",
    description: "Key Biology facts and things to remember for ESAT.",
    href: "/esat-resources/esat-biology-formula-sheet.pdf",
  },
  {
    title: "ESAT Content Specification",
    description: "Official ESAT specification and subject coverage reference.",
    href: "/esat-resources/esat-content-specification.pdf",
  },
];
type TrackKey =
  | "engineering"
  | "physics-chemistry"
  | "physics-biology"
  | "maths2-chemistry"
  | "maths2-biology"
  | "chemistry-biology";

type Difficulty = "easy" | "standard" | "hard";

type MockTile = {
  test_id: string;
  title: string;
  badge: string;
  duration_minutes: number;
  subjects: string;
  href?: string;
  level: 0 | 1 | 2 | 3;
  difficulty: Difficulty;
  available?: boolean;
  solutionUrl?: string | null;
  previousSolutionUrl?: string;
  priorSolutionUrl?: string;
  edition?: string;
  isNew?: boolean;
};

type Track = {
  key: TrackKey;
  label: string;
  subjects: string;
  mocks: MockTile[];
};

type AttemptSummary = {
  id: string;
  test_id: string;
  test_title?: string | null;
  mock_edition?: string;
  attempt_no?: number;
  total_questions?: number | null;
  score?: number | null;
  submitted_at?: string | null;
  practice_settings?: PracticeSettings | null;
  standard_time_estimate?: StandardTimeEstimate | null;
};

type StudentAccessRow = {
  product?: string | null;
  approved?: boolean | null;
  expires_at?: string | null;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : typeof error === "string" ? error : fallback;
}

const TRACKS: Track[] = [
  {
    key: "engineering",
    label: "Engineering",
    subjects: "Math 1 + Physics + Math 2",
    mocks: [
      { test_id: "esat-january-2027-engineering", title: "ESAT January 2027 Predictive Mock Test", badge: "ENGINEERING", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Physics", href: "/esat-practice-tests/tests/esat-january-2027-engineering/reviewed.html", edition: "january-2027-r2", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-january-2027-engineering-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-january-2027-engineering-solutions.pdf", isNew: true },
      { test_id: "esat-october-2026-engineering", title: "ESAT October Mock Test", badge: "ENGINEERING", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Physics", href: "/esat-practice-tests/tests/esat-october-2026-engineering/reviewed.html", edition: "october-2026-r3", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-october-2026-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-october-2026-solutions.pdf", previousSolutionUrl: "/esat-practice-tests/solutions/esat-october-2026-engineering-solution-book.pdf" },
      { test_id: "esat-mock-01", title: "ESAT Mock Test 1", badge: "ENGINEERING", duration_minutes: 120, subjects: "Math 1 + Physics + Math 2", href: "/esat-practice-tests/tests/esat-mock-01/index.html", level: 0, difficulty: "easy", solutionUrl: "https://www.thrivingscholars.com/_files/ugd/98f2c5_c93aaad4b62f4ad88b94adc4c190aaec.pdf" },
      { test_id: "esat-mock-02", title: "ESAT Test 2", badge: "ENGINEERING", duration_minutes: 120, subjects: "Math 1 + Physics + Math 2", href: "/esat-practice-tests/tests/esat-mock-02/index.html", level: 1, difficulty: "standard", solutionUrl: "https://www.thrivingscholars.com/_files/ugd/98f2c5_c0a40b1e8699422eb30c2c72f7e29b6c.pdf" },
      { test_id: "esat-mock-03", title: "ESAT Mock Test 3", badge: "ENGINEERING", duration_minutes: 120, subjects: "Math 1 + Physics + Math 2", href: "/esat-practice-tests/tests/esat-mock-03/index.html", level: 1, difficulty: "standard", solutionUrl: "https://www.thrivingscholars.com/_files/ugd/98f2c5_3d9e1cd4a1df423183eed281e2afd28b.pdf" },
      { test_id: "esat-mock-04", title: "ESAT Mock Test 4", badge: "ENGINEERING", duration_minutes: 120, subjects: "Math 1 + Physics + Math 2", href: "/esat-practice-tests/tests/esat-mock-04/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-mock-04-solutions.pdf" },
      { test_id: "esat-mock-05", title: "ESAT Mock Test 5", badge: "ENGINEERING", duration_minutes: 120, subjects: "Math 1 + Physics + Math 2", href: "/esat-practice-tests/tests/esat-mock-13/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-mock-05-solutions.pdf?v=20260924" },
      { test_id: "esat-recall-2024-25-engineering", title: "ESAT 2024–25 Recall Mock", badge: "ENGINEERING", duration_minutes: 120, subjects: "Math 1 + Math 2 + Physics", href: "/esat-practice-tests/tests/esat-recall-2024-25-engineering/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-engineering-solutions.pdf" },
    ],
  },
  {
    key: "physics-chemistry",
    label: "Physics + Chemistry",
    subjects: "Math 1 + Physics + Chemistry",
    mocks: [
      { test_id: "esat-january-2027-physics-chemistry", title: "ESAT January 2027 Predictive Mock Test", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Physics + Chemistry", href: "/esat-practice-tests/tests/esat-january-2027-physics-chemistry/reviewed.html", edition: "january-2027-r2", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-january-2027-physics-chemistry-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-january-2027-physics-chemistry-solutions.pdf", isNew: true },
      { test_id: "esat-october-2026-physics-chemistry", title: "ESAT October Mock Test", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Physics + Chemistry", href: "/esat-practice-tests/tests/esat-october-2026-physics-chemistry/reviewed.html", edition: "october-2026-r3", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-october-2026-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-october-2026-solutions.pdf", previousSolutionUrl: "/esat-practice-tests/solutions/esat-october-2026-physics-chemistry-solution-book.pdf" },
      { test_id: "esat-physics-chemistry-level-0", title: "Level 0 Easy", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Physics + Chemistry", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-physics-chemistry-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-physics-chemistry-level-0-solutions.pdf" },
      { test_id: "esat-physics-chemistry-level-1", title: "Level 1 Standard", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Physics + Chemistry", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-physics-chemistry-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-physics-chemistry-level-1-solutions.pdf" },
      { test_id: "esat-physics-chemistry-level-2", title: "Level 2 Hard", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Physics + Chemistry", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-physics-chemistry-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-physics-chemistry-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-physics-chemistry", title: "ESAT 2024–25 Recall Mock", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Physics + Chemistry", href: "/esat-practice-tests/tests/esat-recall-2024-25-physics-chemistry/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-physics-chemistry-solutions.pdf" },
    ],
  },
  {
    key: "physics-biology",
    label: "Physics + Biology",
    subjects: "Math 1 + Physics + Biology",
    mocks: [
      { test_id: "esat-january-2027-physics-biology", title: "ESAT January 2027 Predictive Mock Test", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Physics + Biology", href: "/esat-practice-tests/tests/esat-january-2027-physics-biology/reviewed.html", edition: "january-2027-r2", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-january-2027-physics-biology-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-january-2027-physics-biology-solutions.pdf", isNew: true },
      { test_id: "esat-october-2026-physics-biology", title: "ESAT October Mock Test", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Physics + Biology", href: "/esat-practice-tests/tests/esat-october-2026-physics-biology/reviewed.html", edition: "october-2026-r3", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-october-2026-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-october-2026-solutions.pdf", previousSolutionUrl: "/esat-practice-tests/solutions/esat-october-2026-physics-biology-solution-book.pdf" },
      { test_id: "esat-physics-biology-level-0", title: "Level 0 Easy", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Physics + Biology", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-physics-biology-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-physics-biology-level-0-solutions.pdf" },
      { test_id: "esat-physics-biology-level-1", title: "Level 1 Standard", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Physics + Biology", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-physics-biology-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-physics-biology-level-1-solutions.pdf" },
      { test_id: "esat-physics-biology-level-2", title: "Level 2 Hard", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Physics + Biology", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-physics-biology-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-physics-biology-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-physics-biology", title: "ESAT 2024–25 Recall Mock", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Physics + Biology", href: "/esat-practice-tests/tests/esat-recall-2024-25-physics-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-physics-biology-solutions.pdf" },
    ],
  },
  {
    key: "maths2-chemistry",
    label: "Maths 2 + Chemistry",
    subjects: "Math 1 + Math 2 + Chemistry",
    mocks: [
      { test_id: "esat-january-2027-maths-2-chemistry", title: "ESAT January 2027 Predictive Mock Test", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Chemistry", href: "/esat-practice-tests/tests/esat-january-2027-maths-2-chemistry/reviewed.html", edition: "january-2027-r2", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-january-2027-maths-2-chemistry-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-january-2027-maths-2-chemistry-solutions.pdf", isNew: true },
      { test_id: "esat-october-2026-maths-2-chemistry", title: "ESAT October Mock Test", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Chemistry", href: "/esat-practice-tests/tests/esat-october-2026-maths-2-chemistry/reviewed.html", edition: "october-2026-r3", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-october-2026-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-october-2026-solutions.pdf", previousSolutionUrl: "/esat-practice-tests/solutions/esat-october-2026-maths-2-chemistry-solution-book.pdf" },
      { test_id: "esat-maths2-chemistry-level-0", title: "Level 0 Easy", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Chemistry", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-maths2-chemistry-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-chemistry-level-0-solutions.pdf" },
      { test_id: "esat-maths2-chemistry-level-1", title: "Level 1 Standard", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Chemistry", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-maths2-chemistry-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-chemistry-level-1-solutions.pdf" },
      { test_id: "esat-maths2-chemistry-level-2", title: "Level 2 Hard", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Chemistry", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-maths2-chemistry-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-chemistry-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-maths2-chemistry", title: "ESAT 2024–25 Recall Mock", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Chemistry", href: "/esat-practice-tests/tests/esat-recall-2024-25-maths2-chemistry/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-maths2-chemistry-solutions.pdf" },
    ],
  },
  {
    key: "maths2-biology",
    label: "Maths 2 + Biology",
    subjects: "Math 1 + Math 2 + Biology",
    mocks: [
      { test_id: "esat-january-2027-maths-2-biology", title: "ESAT January 2027 Predictive Mock Test", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Biology", href: "/esat-practice-tests/tests/esat-january-2027-maths-2-biology/reviewed.html", edition: "january-2027-r2", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-january-2027-maths-2-biology-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-january-2027-maths-2-biology-solutions.pdf", isNew: true },
      { test_id: "esat-october-2026-maths-2-biology", title: "ESAT October Mock Test", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Biology", href: "/esat-practice-tests/tests/esat-october-2026-maths-2-biology/reviewed.html", edition: "october-2026-r3", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-october-2026-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-october-2026-solutions.pdf", previousSolutionUrl: "/esat-practice-tests/solutions/esat-october-2026-maths-2-biology-solution-book.pdf" },
      { test_id: "esat-maths2-biology-level-0", title: "Level 0 Easy", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-maths2-biology-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-biology-level-0-solutions.pdf" },
      { test_id: "esat-maths2-biology-level-1", title: "Level 1 Standard", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-maths2-biology-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-biology-level-1-solutions.pdf" },
      { test_id: "esat-maths2-biology-level-2", title: "Level 2 Hard", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-maths2-biology-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-biology-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-maths2-biology", title: "ESAT 2024–25 Recall Mock", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", href: "/esat-practice-tests/tests/esat-recall-2024-25-maths2-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-maths2-biology-solutions.pdf" },
    ],
  },
  {
    key: "chemistry-biology",
    label: "Biology + Chemistry",
    subjects: "Math 1 + Biology + Chemistry",
    mocks: [
      { test_id: "esat-january-2027-chemistry-biology", title: "ESAT January 2027 Predictive Mock Test", badge: "BIOLOGY + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Biology + Chemistry", href: "/esat-practice-tests/tests/esat-january-2027-chemistry-biology/reviewed.html", edition: "january-2027-r2", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-january-2027-chemistry-biology-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-january-2027-chemistry-biology-solutions.pdf", isNew: true },
      { test_id: "esat-october-2026-chemistry-biology", title: "ESAT October Mock Test", badge: "BIOLOGY + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Biology + Chemistry", href: "/esat-practice-tests/tests/esat-october-2026-chemistry-biology/reviewed.html", edition: "october-2026-r3", level: 2, difficulty: "hard", solutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/v20261217/esat-october-2026-solutions.pdf", priorSolutionUrl: "https://apps.thrivingscholars.com/esat-practice-tests/solutions/esat-october-2026-solutions.pdf", previousSolutionUrl: "/esat-practice-tests/solutions/esat-october-2026-biology-chemistry-solution-book.pdf" },
      { test_id: "esat-chemistry-biology-level-0", title: "Level 0 Easy", badge: "BIOLOGY + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Biology + Chemistry", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-chemistry-biology-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-biology-chemistry-level-0-solutions.pdf" },
      { test_id: "esat-chemistry-biology-level-1", title: "Level 1 Standard", badge: "BIOLOGY + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Biology + Chemistry", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-chemistry-biology-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-biology-chemistry-level-1-solutions.pdf" },
      { test_id: "esat-chemistry-biology-level-2", title: "Level 2 Hard", badge: "BIOLOGY + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Biology + Chemistry", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-chemistry-biology-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-biology-chemistry-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-chemistry-biology", title: "ESAT 2024–25 Recall Mock", badge: "BIOLOGY + CHEMISTRY", duration_minutes: 120, subjects: "Math 1 + Biology + Chemistry", href: "/esat-practice-tests/tests/esat-recall-2024-25-chemistry-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-biology-chemistry-solutions.pdf" },
    ],
  },
];

function fmtDate(value?: string | null) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

function EsatClassesSchedule() {
  const observer = React.useRef<ResizeObserver | null>(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  function fitSchedule(frame: HTMLIFrameElement) {
    observer.current?.disconnect();
    const body = frame.contentDocument?.body;
    if (!body || typeof ResizeObserver === "undefined") return;

    // The same-origin schedule loads asynchronously and reflows on narrow screens.
    // Measure its body so the frame can shrink as well as grow.
    observer.current = new ResizeObserver(() => {
      frame.style.height = `${Math.ceil(body.getBoundingClientRect().height)}px`;
    });
    observer.current.observe(body);
  }

  return (
    <iframe
      src="/esat-classes/index.html"
      title="ESAT Classes Schedule"
      onLoad={event => fitSchedule(event.currentTarget)}
      style={{ width: "100%", height: "78vh", display: "block", border: 0, borderRadius: 14, background: "white" }}
      allow="clipboard-read; clipboard-write; fullscreen"
    />
  );
}

export default function ESATDashboardClient({ uiMark }: { uiMark: string }) {
  const supabase = useMemo(() => supabaseBrowser(), []);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [viewer, setViewer] = useState("");
  const [selectedSection, setActive] = useState<Section>("practice");
  const [activeTrack, setActiveTrack] = useState<TrackKey>("engineering");
  const [products, setProducts] = useState<EsatProduct[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const [latestByTestId, setLatestByTestId] = useState<Record<string, AttemptSummary>>({});
  const [attemptsLoading, setAttemptsLoading] = useState(true);
  const [attemptsErr, setAttemptsErr] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalAttempts, setModalAttempts] = useState<AttemptSummary[]>([]);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const [solOpen, setSolOpen] = useState(false);
  const [solTitle, setSolTitle] = useState("");
  const [solUrl, setSolUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const {
          data: { user },
          error: userErr,
        } = await withServiceTimeout(supabase.auth.getUser());
        if (cancelled) return;
        if (userErr && !isMissingSession(userErr)) throw userErr;

        if (userErr || !user?.email) {
          window.location.href = "/login?next=/esat";
          return;
        }

        setEmail(user.email);
        setViewer(user.id);

        const { data, error } = await supabase
          .from("student_access")
          .select("product, approved, expires_at")
          .ilike("email", user.email)
          .eq("approved", true)
          .retry(false);

        if (cancelled) return;

        if (error) {
          setErr(SERVICE_RETRY_MESSAGE);
          setLoading(false);
          return;
        }

        const now = Date.now();

        const accessRows = (data || []) as StudentAccessRow[];
        const ps = accessRows
          .filter((r) => {
            if (!r?.approved) return false;
            if (!r?.expires_at) return true;
            return new Date(r.expires_at).getTime() > now;
          })
          .map((r) => String(r.product || ""))
          .filter(
            (p): p is EsatProduct =>
              p === "esat-practice-tests" ||
              p === "esat-question-bank" ||
              p === "esat-classes"
          );

        const unique = Array.from(new Set(ps));
        setProducts(unique);

        setActive(initialSection(window.location.search, {
          bank: unique.includes("esat-question-bank"),
          practice: unique.includes("esat-practice-tests"),
          classes: unique.includes("esat-classes"),
        }));
        let savedTrack: string | null = null;
        try { savedTrack = localStorage.getItem("ts:esat:pathway:v1:" + user.id); } catch {}
        setActiveTrack(TRACKS.find(track => track.key === savedTrack)?.key ?? "engineering");
        setLoading(false);
      } catch (e: unknown) {
        if (cancelled) return;
        console.error("ESAT access service unavailable", e);
        setErr(SERVICE_RETRY_MESSAGE);
        setLoading(false);
      }
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [supabase, retryAttempt]);

  const hasPractice = products.includes("esat-practice-tests");
  const hasBank = products.includes("esat-question-bank");
  const hasClasses = products.includes("esat-classes");
  const tour = usePortalTour("esat", viewer, hasBank, hasPractice);
  const active = tour.section ?? selectedSection;

  useEffect(() => {
    if (loading) return;
    if (!hasPractice) return;

    let cancelled = false;

    async function loadAttempts() {
      setAttemptsLoading(true);
      setAttemptsErr(null);

      try {
        const res = await fetch("/api/practice-tests/attempts", {
          method: "GET",
          credentials: "include",
        });

        const json = await res.json();

        if (!res.ok) throw new Error(json?.error || "Failed to load attempts.");

        const map: Record<string, AttemptSummary> = {};

        for (const row of json?.latest || []) {
          if (row?.test_id) map[row.test_id] = row;
        }

        if (!cancelled) setLatestByTestId(map);
      } catch (e: unknown) {
        if (!cancelled) {
          setLatestByTestId({});
          setAttemptsErr(errorMessage(e, "Failed to load attempts."));
        }
      } finally {
        if (!cancelled) setAttemptsLoading(false);
      }
    }

    loadAttempts();

    return () => {
      cancelled = true;
    };
  }, [loading, hasPractice]);

  const showNoAccess = !loading && !hasPractice && !hasBank && !hasClasses;
  // Only a student's explicit selection saves a pathway, never the default or a tour preview.
  const currentTrack = TRACKS.find(t => t.key === activeTrack) ?? TRACKS[0];
  const visibleMocks = currentTrack.mocks;

  function chooseTrack(value: string) {
    const track = TRACKS.find(item => item.key === value);
    if (!track) return;
    setActiveTrack(track.key);
    try { localStorage.setItem("ts:esat:pathway:v1:" + viewer, track.key); } catch {}
  }

  function openTest(t: MockTile) {
    if (t.available === false || !t.href) return;
    window.location.href = t.href;
  }

  async function openAttempts(t: MockTile) {
    setModalOpen(true);
    setModalTitle(`${t.title} Attempts`);
    setModalAttempts([]);
    setModalLoading(true);
    setModalErr(null);

    try {
      const res = await fetch(`/api/practice-tests/attempts?test_id=${encodeURIComponent(t.test_id)}`, {
        credentials: "include",
      });

      const json = await res.json();

      if (!res.ok) throw new Error(json?.error || "Failed to load attempts.");

      setModalAttempts((json?.attempts || []) as AttemptSummary[]);
    } catch (e: unknown) {
      setModalErr(errorMessage(e, "Failed to load attempts."));
      setModalAttempts([]);
    } finally {
      setModalLoading(false);
    }
  }

  function solutionForAttempt(mock: MockTile, attempt?: AttemptSummary) {
    if (!attempt || !mock.edition || mock.edition === attempt.mock_edition) return mock.solutionUrl;
    if (mock.previousSolutionUrl && attempt.mock_edition !== "october-2026-r2") return mock.previousSolutionUrl;
    return mock.priorSolutionUrl;
  }

  function attemptSolutionLink(attempt: AttemptSummary) {
    const mock = visibleMocks.find(item => item.test_id === attempt.test_id);
    if (!mock?.edition) return null;
    return <> · <a href={solutionForAttempt(mock,attempt) ?? undefined} target="_blank" rel="noopener noreferrer">
      {mock.edition === attempt.mock_edition ? "Worked solutions" : "Earlier solutions"}
    </a></>;
  }

  function openSolutions(t: MockTile) {
    const latest = latestByTestId[t.test_id];
    const previous = latest && t.edition && latest.mock_edition !== t.edition;
    setSolTitle(`${t.title} · ${previous ? "Earlier solutions" : "Solutions"}`);
    setSolUrl(solutionForAttempt(t, latest) || null);
    setSolOpen(true);
  }

  if (err && !loading) {
    return <ServiceRetry onRetry={() => { setErr(null); setLoading(true); setRetryAttempt(n => n + 1); }} />;
  }

  if (!loading && tour.error) return <ServiceRetry onRetry={tour.retry} />;

  if (loading || tour.pending) {
    return (
      <div className={`${styles.page} ${styles.esatPage}`} data-ui={uiMark} data-tour-pending="">
        <div className={styles.topbar}>
          <div className={styles.brand}>
            <div className={styles.brandName}>Thriving Scholars</div>
            <div className={styles.brandTag}>ESAT Student Portal</div>
          </div>
          <div className={styles.right}>
            <div className={styles.pill}>Loading...</div>
          </div>
        </div>

        <div className={styles.main}>
          <div className={styles.card}>
            <div className={styles.cardTitle}>Loading your ESAT portal...</div>
            <div className={styles.muted}>Checking your ESAT product access.</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.page} ${styles.esatPage}`} data-ui={uiMark} data-portal-section={active}
      data-dialog-open={modalOpen || solOpen ? "" : undefined}>
      {tour.overlay}
      <div className={styles.topbar} data-tmua-bank-header>
        <div className={styles.brand}>
          <div className={styles.brandName}>Thriving Scholars</div>
          <div className={styles.brandTag}>ESAT Student Portal</div>
        </div>

        <div className={styles.right}>
          <div className={styles.pill}>Signed in as {email || "student"}</div>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => (window.location.href = "/api/logout")}
          >
            Logout
          </button>
        </div>
      </div>

      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          {!showNoAccess && (
            <StudyNavigation exam="ESAT" active={active} onSelect={setActive}
              access={{ bank: hasBank, practice: hasPractice, classes: hasClasses }} />
          )}
          <div className={`${styles.card} ${styles.supportCard}`}>
            <strong>Support</strong>
            <a href="mailto:outreach@thrivingscholars.com">outreach@<wbr/>thrivingscholars.com</a>
            <a href="https://wa.me/447459070019">WhatsApp · +44 7459 070019</a>
          </div>
        </aside>

        <div className={styles.main} role={active === "bank" && !tour.demo && !showNoAccess ? undefined : "main"}>
          {!showNoAccess && <EsatPredictionStrip />}
          {showNoAccess ? (
            <div className={styles.card}>
              <div className={styles.cardTitle}>No ESAT products enabled</div>
              <div className={styles.muted}>
                Signed in as <b>{email}</b>, but no active ESAT product access was found.
                {err ? (
                  <>
                    <br />
                    Error: <b>{err}</b>
                  </>
                ) : null}
              </div>
            </div>
          ) : tour.demo ? tour.demo : active === "practice" ? (
            <>
              <h1 className={styles.h1}>Practice Tests</h1>

              <div className={styles.metaRow}>
                <div className={styles.meta}>
                  <span className={styles.dot} /> {currentTrack.subjects}
                </div>
                <div className={styles.meta}>
                  {visibleMocks.length} full mock test{visibleMocks.length === 1 ? "" : "s"}
                </div>
                {attemptsLoading ? <div className={styles.meta}>Loading attempts...</div> : null}
                {attemptsErr ? <div className={styles.meta}>Attempt history unavailable</div> : null}
              </div>

              <div data-tour-tracks="" role="group" aria-label="Your ESAT modules"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  margin: "0 0 18px",
                }}
              >
                {TRACKS.map((track) => (
                  <button
                    key={track.key}
                    type="button"
                    onClick={() => chooseTrack(track.key)}
                    aria-pressed={activeTrack === track.key}
                    style={{
                      border: activeTrack === track.key ? "2px solid #7A1F24" : "2px solid rgba(0,0,0,.14)",
                      background: activeTrack === track.key ? "#FFF3D1" : "#ffffff",
                      color: "#141414",
                      borderRadius: 999,
                      padding: "10px 14px",
                      fontWeight: 950,
                      cursor: "pointer",
                      fontSize: 13,
                      letterSpacing: ".02em",
                    }}
                  >
                    {track.label}
                  </button>
                ))}
              </div>

              <section aria-label="All practice tests"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(330px, 100%), 1fr))",
                  gap: 12,
                  maxWidth: 1120,
                }}
              >
                {visibleMocks.map((mock) => {
                  const latest = latestByTestId[mock.test_id];
                  const attempted = !!latest;
                  const previous = latest && mock.edition && latest.mock_edition !== mock.edition;
                  const date = fmtDate(latest?.submitted_at);

                  const level = mock.level;
                  const unavailable = mock.available === false || !mock.href;
                  const levelTag = `LEVEL ${level}`;
                  const levelDescription =
                    mock.difficulty === "easy"
                      ? "Easy"
                      : mock.difficulty === "standard"
                        ? "Standard"
                        : "Hard";

                  const levelColor =
                    mock.difficulty === "easy"
                      ? "#2F7D4A"
                      : mock.difficulty === "standard"
                        ? "#D97706"
                        : "#B4232C";

                  const levelBackground =
                    mock.difficulty === "easy"
                      ? "#F7FCF8"
                      : mock.difficulty === "standard"
                        ? "#FFFBF2"
                        : "#FFF8F8";

                  const levelBorder =
                    mock.difficulty === "easy"
                      ? "#B9DDC3"
                      : mock.difficulty === "standard"
                        ? "#F2C56B"
                        : "#E7BABC";

                  const levelPillBackground =
                    mock.difficulty === "easy"
                      ? "#E4F4E8"
                      : mock.difficulty === "standard"
                        ? "#FFF1CC"
                        : "#FBE7E8";

                  return (
                    <article
                      key={mock.test_id} data-tour-test=""
                      style={{
                        background: mock.isNew ? "#9C1C28" : levelBackground,
                        color: mock.isNew ? "#FFFFFF" : undefined,
                        border: `1px solid ${mock.isNew ? "#7A1620" : levelBorder}`,
                        borderTop: `4px solid ${mock.isNew ? "#FEC94F" : levelColor}`,
                        borderRadius: 16,
                        padding: 14,
                        minHeight: 185,
                        boxShadow: "0 1px 0 rgba(0,0,0,.04)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
                        <h3
                          style={{
                            margin: 0,
                            flex: 1,
                            fontSize: 17,
                            lineHeight: 1.25,
                            fontWeight: 950,
                            letterSpacing: "-.01em",
                          }}
                        >
                          {mock.title}
                        </h3>
                        {mock.isNew ? (
                          <span
                            style={{
                              flexShrink: 0,
                              padding: "7px 10px",
                              background: "#FEC94F",
                              color: "#60131B",
                              borderRadius: 8,
                              fontSize: 14,
                              lineHeight: 1,
                              fontWeight: 950,
                              letterSpacing: ".06em",
                            }}
                          >
                            NEW
                          </span>
                        ) : null}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 7,
                          marginBottom: 10,
                        }}
                      >
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            padding: "5px 9px",
                            borderRadius: 999,
                            background: levelPillBackground,
                            color: levelColor,
                            border: `1px solid ${levelBorder}`,
                            fontSize: 11,
                            lineHeight: 1,
                            fontWeight: 950,
                            letterSpacing: ".035em",
                          }}
                        >
                          {levelTag}
                        </span>

                        <span
                          style={{
                            color: mock.isNew ? "#FFFFFF" : levelColor,
                            fontSize: 11,
                            fontWeight: 850,
                          }}
                        >
                          {levelDescription}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 950,
                          color: mock.isNew ? "#FFFFFF" : "#4B5563",
                          textTransform: "uppercase",
                          letterSpacing: ".03em",
                          marginBottom: 10,
                        }}
                      >
                        {mock.badge} · {mock.duration_minutes} min
                      </div>

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          border: "1px solid #E5E7EB",
                          borderRadius: 999,
                          padding: "7px 10px",
                          fontSize: 12,
                          fontWeight: 950,
                          marginBottom: 12,
                          background: "#fff",
                          color: mock.isNew ? "#7A1620" : undefined,
                        }}
                      >
                        {mock.subjects}
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 900,
                          color: mock.isNew ? "#FFFFFF" : "#5E5E5E",
                          marginBottom: 16,
                          minHeight: 18,
                        }}
                      >
                        {unavailable
                          ? "Test content coming soon"
                          : attempted
                          ? `Latest score ${latest.score ?? "—"}/${latest.total_questions || 81}${date ? ` · ${date}` : ""}${previous ? " · Earlier edition" : ""}`
                          : attemptsLoading ? "Loading attempts..." : attemptsErr ? "Attempts unavailable" : "Not attempted yet"}
                        <PracticeAttemptSettings settings={latest?.practice_settings} estimate={latest?.standard_time_estimate} programme="ESAT" />
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => openTest(mock)}
                          disabled={unavailable}
                          style={{
                            border: 0,
                            background: unavailable ? "#E5E7EB" : "#FEC94F",
                            color: unavailable ? "#6B7280" : "#141414",
                            borderRadius: 12,
                            padding: "11px 13px",
                            fontSize: 13,
                            fontWeight: 950,
                            cursor: unavailable ? "not-allowed" : "pointer",
                          }}
                        >
                          {unavailable ? "Coming soon" : previous ? "Start revised mock" : attempted ? "Retake →" : "Start →"}
                        </button>

                        {!unavailable ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openAttempts(mock)}
                              style={{
                                border: "1px solid #E5E7EB",
                                background: "#ffffff",
                                color: "#141414",
                                borderRadius: 12,
                                padding: "11px 13px",
                                fontSize: 13,
                                fontWeight: 950,
                                cursor: "pointer",
                              }}
                            >
                              View attempts
                            </button>

                            <button
                              type="button"
                              onClick={() => openSolutions(mock)}
                              style={{
                                border: "1px solid #E5E7EB",
                                background: "#ffffff",
                                color: "#141414",
                                borderRadius: 12,
                                padding: "11px 13px",
                                fontSize: 13,
                                fontWeight: 950,
                                cursor: "pointer",
                              }}
                            >
                              {previous ? "Earlier solutions" : "Solutions"}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </section>
            </>
          ) : active === "bank" ? (
            <>
              <BankOverview embedded />
              <details className={styles.studyChoices}>
                <summary>More practice options</summary>
                <div className={styles.card}>
                  <a href="/esat-question-bank" className={styles.btn}>Open ESAT Question Bank on its own</a>
                  <PastPaperPracticeLink />
                </div>
              </details>

              <details className={styles.studyChoices}>
                <summary>How to use the ESAT Question Bank</summary>
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #ECECEC" }}>
                  <div className={styles.muted} style={{ marginBottom: 14, maxWidth: 920, lineHeight: 1.55 }}>
                    You do not need to practise every science module. Select the papers required by your chosen course,
                    then combine focused learning sessions with timed work and regular review.
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                    {[
                      { title: "Module, topic & difficulty filters", text: "Build a pool from the exact ESAT modules, topics and difficulty levels you want to practise." },
                      { title: "Compatible with every pathway", text: "The bank includes Mathematics 1, Mathematics 2, Physics, Chemistry and Biology, so you can match the combination required for your application." },
                      { title: "Question timer", text: "Toggle the timer on for pace awareness or off for untimed learning. Each fresh re-attempt starts its own question time." },
                      { title: "Topic cards & Saved", text: "Open a topic, save uncertain questions and return to your saved or incorrect answers from the progress filter." },
                      { title: "Hints, checks & solutions", text: "Use a hint when needed, check your response, then compare your method with the worked solution." },
                      { title: "AI feedback on your working", text: "Write or type your steps, or select Add photo to upload from your device or scan a QR code with your phone. Select Submit working to get feedback." },
                      { title: "Saved progress", text: "Answered, correct and accuracy totals sync to your login, so filters can also isolate unseen, incorrect or flagged questions." },
                      { title: "Predicted module scores", text: "As your saved Question Bank and test evidence grows, the dashboard refreshes your predicted ESAT module scores." },
                      { title: "Sort for the session you need", text: "Order the pool by difficulty or use saved status to create a focused correction and re-attempt session." },
                    ].map((item) => (
                      <div key={item.title} style={{ border: "1px solid #E7E7E7", borderRadius: 12, padding: 14, background: "#FFFFFF" }}>
                        <div style={{ color: "#7A1F24", fontWeight: 900, fontSize: 13, marginBottom: 5 }}>{item.title}</div>
                        <div style={{ color: "#667085", fontWeight: 650, fontSize: 12, lineHeight: 1.5 }}>{item.text}</div>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: 14, borderLeft: "4px solid #FEC94F", borderRadius: 10, padding: "11px 13px", background: "#FFF8E5", color: "#5E5E5E", fontSize: 12, fontWeight: 750, lineHeight: 1.5 }}>
                    Your predicted ESAT module scores are preparation estimates based on the evidence for each of your selected subjects. They are not official ESAT results.
                  </div>
                </div>
              </details>
            </>
          ) : active === "resources" ? (
            <>
              <div className={styles.h1}>Resources</div>

              <div className={styles.metaRow}>
                <div className={styles.meta}>
                  <span className={styles.dot} /> Downloadable ESAT PDFs
                </div>
                <div className={styles.meta}>Formula sheets · Specification · Subject guides</div>
              </div>

              <section
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(270px, 100%), 1fr))",
                  gap: 14,
                  maxWidth: 980,
                }}
              >
                {ESAT_RESOURCE_PDFS.map((pdf) => (
                  <a
                    key={pdf.href} data-tour-resources=""
                    href={pdf.href}
                    target="_blank"
                    rel="noreferrer"
                    download
                    style={{
                      display: "block",
                      background: "#ffffff",
                      border: "1px solid #E5E7EB",
                      borderRadius: 18,
                      padding: 18,
                      color: "#141414",
                      textDecoration: "none",
                      boxShadow: "0 1px 0 rgba(0,0,0,.04)",
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        display: "grid",
                        placeItems: "center",
                        background: "#FFF3D1",
                        border: "1px solid #F0DC8C",
                        fontSize: 22,
                        marginBottom: 14,
                      }}
                    >
                      📄
                    </div>

                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 950,
                        letterSpacing: "-.02em",
                        marginBottom: 8,
                        lineHeight: 1.15,
                      }}
                    >
                      {pdf.title}
                    </div>

                    <div
                      style={{
                        color: "#667085",
                        fontSize: 13,
                        fontWeight: 750,
                        lineHeight: 1.45,
                        marginBottom: 14,
                      }}
                    >
                      {pdf.description}
                    </div>

                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        borderRadius: 999,
                        padding: "9px 12px",
                        background: "#FEC94F",
                        color: "#141414",
                        fontSize: 12,
                        fontWeight: 950,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                      }}
                    >
                      Download PDF →
                    </div>
                  </a>
                ))}
              </section>
            </>
          ) : (
            <>
              <div className={styles.h1}>Classes</div>

              <div className={styles.metaRow}>
                <div className={styles.meta}>
                  <span className={styles.dot} /> ESAT Live Classes
                </div>
                <div className={styles.meta}>Batches · Schedule · Join Zoom</div>
              </div>

              <div className={styles.card}>
                <div className={styles.cardTitle}>ESAT Group Sessions</div>
                <div className={styles.muted} style={{ marginBottom: 14 }}>
                  View the upcoming ESAT schedule below.
                </div>

                <EsatClassesSchedule />
              </div>
            </>
          )}
          {!showNoAccess && active === "resources" && !tour.overlay && (
            <>
              <GoodLuckPopup programme="esat" />
              <ErasableNotepadPopup forcePortal />
            </>
          )}
        </div>
      </div>

      {modalOpen ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17,24,39,.45)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setModalOpen(false)}
        >
          <div
            style={{
              width: "min(720px, 100%)",
              maxHeight: "78vh",
              overflow: "auto",
              background: "#fff",
              borderRadius: 18,
              border: "1px solid #E5E7EB",
              padding: 20,
              boxShadow: "0 18px 50px rgba(0,0,0,.18)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 14, alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: 22 }}>{modalTitle}</h2>
              <button className={styles.btn} type="button" onClick={() => setModalOpen(false)}>
                Close
              </button>
            </div>

            <div style={{ marginTop: 16 }}>
              {modalLoading ? (
                <div className={styles.muted}>Loading attempts...</div>
              ) : modalErr ? (
                <div className={styles.muted}>{modalErr}</div>
              ) : modalAttempts.length === 0 ? (
                <div className={styles.muted}>No attempts found yet.</div>
              ) : (
                modalAttempts.map((a, index) => (
                  <div
                    key={a.id || `${a.test_id}-${index}`}
                    style={{
                      border: "1px solid #E5E7EB",
                      borderRadius: 12,
                      padding: 12,
                      marginTop: 10,
                    }}
                  >
                    <b>Attempt {a.attempt_no ?? index + 1}</b>
                    {attemptSolutionLink(a)}
                    <div className={styles.muted}>
                      Score {a.score ?? 0}/{a.total_questions || 81}
                      {a.submitted_at ? ` · ${fmtDate(a.submitted_at)}` : ""}
                    </div>
                    <PracticeAttemptSettings settings={a.practice_settings} estimate={a.standard_time_estimate} detailed programme="ESAT" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {solOpen ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17,24,39,.45)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setSolOpen(false)}
        >
          <div
            style={{
              width: "min(920px, 100%)",
              height: solUrl ? "78vh" : "auto",
              background: "#fff",
              borderRadius: 18,
              border: "1px solid #E5E7EB",
              padding: 20,
              boxShadow: "0 18px 50px rgba(0,0,0,.18)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 14, alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: 22 }}>{solTitle}</h2>
              <button className={styles.btn} type="button" onClick={() => setSolOpen(false)}>
                Close
              </button>
            </div>

            {solUrl ? (
              <iframe
                src={solUrl}
                title={solTitle}
                style={{
                  width: "100%",
                  height: "calc(100% - 52px)",
                  border: "1px solid #E5E7EB",
                  borderRadius: 12,
                  marginTop: 14,
                }}
              />
            ) : (
              <div className={styles.muted} style={{ marginTop: 16 }}>
                Solutions will be attached here once the ESAT mock solutions are uploaded.
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

