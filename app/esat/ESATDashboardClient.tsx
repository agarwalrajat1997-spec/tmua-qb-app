"use client";

import NotepadBanner from "../_components/NotepadBanner";
import React, { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/utils/supabase/browser";
import { isMissingSession, withServiceTimeout, SERVICE_RETRY_MESSAGE } from "@/lib/auth/service-recovery";
import ServiceRetry from "../components/ServiceRetry";
import PastPaperPracticeLink from "../components/PastPaperPracticeLink";
import PracticeAttemptSettings from "../components/PracticeAttemptSettings";
import type { PracticeSettings, StandardTimeEstimate } from "@/lib/practice-settings";
import styles from "../dashboard/dashboard.module.css";
import EsatPredictionStrip from "./EsatPredictionStrip";
import GoodLuckPopup from "../_components/GoodLuckPopup";

import { usePortalTour } from "../_components/tour/PortalTour";
import dynamic from "next/dynamic";
const BankOverview = dynamic(() => import("../esat-question-bank/QuestionBank"));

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
      { test_id: "esat-october-2026-engineering", title: "ESAT October 2026 Practice Test", badge: "ENGINEERING", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Physics", href: "/esat-practice-tests/tests/esat-october-2026-engineering/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-october-2026-engineering-solution-book.pdf", isNew: true },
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
      { test_id: "esat-october-2026-physics-chemistry", title: "ESAT October 2026 Practice Test", badge: "PHYSICS + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Physics + Chemistry", href: "/esat-practice-tests/tests/esat-october-2026-physics-chemistry/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-october-2026-physics-chemistry-solution-book.pdf", isNew: true },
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
      { test_id: "esat-october-2026-physics-biology", title: "ESAT October 2026 Practice Test", badge: "PHYSICS + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Physics + Biology", href: "/esat-practice-tests/tests/esat-october-2026-physics-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-october-2026-physics-biology-solution-book.pdf", isNew: true },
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
      { test_id: "esat-october-2026-maths-2-chemistry", title: "ESAT October 2026 Practice Test", badge: "MATHS 2 + CHEMISTRY", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Chemistry", href: "/esat-practice-tests/tests/esat-october-2026-maths-2-chemistry/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-october-2026-maths-2-chemistry-solution-book.pdf", isNew: true },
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
      { test_id: "esat-october-2026-maths-2-biology", title: "ESAT October 2026 Practice Test", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Mathematics 2 + Biology", href: "/esat-practice-tests/tests/esat-october-2026-maths-2-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-october-2026-maths-2-biology-solution-book.pdf", isNew: true },
      { test_id: "esat-maths2-biology-level-0", title: "Level 0 Easy", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-maths2-biology-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-biology-level-0-solutions.pdf" },
      { test_id: "esat-maths2-biology-level-1", title: "Level 1 Standard", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-maths2-biology-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-biology-level-1-solutions.pdf" },
      { test_id: "esat-maths2-biology-level-2", title: "Level 2 Hard", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-maths2-biology-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-maths2-biology-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-maths2-biology", title: "ESAT 2024–25 Recall Mock", badge: "MATHS 2 + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Math 2 + Biology", href: "/esat-practice-tests/tests/esat-recall-2024-25-maths2-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-maths2-biology-solutions.pdf" },
    ],
  },
  {
    key: "chemistry-biology",
    label: "Chemistry + Biology",
    subjects: "Math 1 + Chemistry + Biology",
    mocks: [
      { test_id: "esat-october-2026-chemistry-biology", title: "ESAT October 2026 Practice Test", badge: "CHEMISTRY + BIOLOGY", duration_minutes: 120, subjects: "Mathematics 1 + Chemistry + Biology", href: "/esat-practice-tests/tests/esat-october-2026-chemistry-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-october-2026-chemistry-biology-solution-book.pdf", isNew: true },
      { test_id: "esat-chemistry-biology-level-0", title: "Level 0 Easy", badge: "CHEMISTRY + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Chemistry + Biology", level: 0, difficulty: "easy", href: "/esat-practice-tests/tests/esat-chemistry-biology-level-0/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-chemistry-biology-level-0-solutions.pdf" },
      { test_id: "esat-chemistry-biology-level-1", title: "Level 1 Standard", badge: "CHEMISTRY + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Chemistry + Biology", level: 1, difficulty: "standard", href: "/esat-practice-tests/tests/esat-chemistry-biology-level-1/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-chemistry-biology-level-1-solutions.pdf" },
      { test_id: "esat-chemistry-biology-level-2", title: "Level 2 Hard", badge: "CHEMISTRY + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Chemistry + Biology", level: 2, difficulty: "hard", href: "/esat-practice-tests/tests/esat-chemistry-biology-level-2/index.html", solutionUrl: "/esat-practice-tests/solutions/esat-chemistry-biology-level-2-solutions.pdf" },
      { test_id: "esat-recall-2024-25-chemistry-biology", title: "ESAT 2024–25 Recall Mock", badge: "CHEMISTRY + BIOLOGY", duration_minutes: 120, subjects: "Math 1 + Chemistry + Biology", href: "/esat-practice-tests/tests/esat-recall-2024-25-chemistry-biology/index.html", level: 2, difficulty: "hard", solutionUrl: "/esat-practice-tests/solutions/esat-2024-2025-recall-mock-chemistry-biology-solutions.pdf" },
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
  const [attemptsLoading, setAttemptsLoading] = useState(false);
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

        const requestedSection = new URLSearchParams(window.location.search).get("section");
        if (requestedSection === "resources") setActive("resources");
        else if (requestedSection === "bank" && unique.includes("esat-question-bank")) setActive("bank");
        else if (requestedSection === "classes" && unique.includes("esat-classes")) setActive("classes");
        else if (unique.includes("esat-practice-tests")) setActive("practice");
        else if (unique.includes("esat-question-bank")) setActive("bank");
        else if (unique.includes("esat-classes")) setActive("classes");
        else setActive("practice");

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
  const tour = usePortalTour("esat", viewer, hasBank, hasPractice, () => setActive("bank"));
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
  const lockStyle: React.CSSProperties = { opacity: 0.45, cursor: "not-allowed" };
  const currentTrack = TRACKS.find((t) => t.key === activeTrack) || TRACKS[0];

  // ESAT practice-test display policy
  // Every pathway uses the same scale: Level 0 Easy, Level 1 Standard,
  // and Level 2 Hard. New releases appear first in each pathway.
  const visibleMocks = currentTrack.mocks;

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

  function openSolutions(t: MockTile) {
    setSolTitle(`${t.title} Solutions`);
    setSolUrl(t.solutionUrl || null);
    setSolOpen(true);
  }

  if (err && !loading) {
    return <ServiceRetry onRetry={() => { setErr(null); setLoading(true); setRetryAttempt(n => n + 1); }} />;
  }

  if (loading) {
    return (
      <div className={styles.page} data-ui={uiMark} data-tour-pending="">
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
    <div className={styles.page} data-ui={uiMark} data-tour-pending={tour.pending || undefined} inert={tour.pending}>
      {tour.overlay}
      {!showNoAccess && <GoodLuckPopup programme="esat" />}
      <div className={styles.topbar}>
        <div className={styles.brand}>
          <div className={styles.brandName}>Thriving Scholars</div>
          <div className={styles.brandTag}>ESAT Student Portal</div>
        </div>

        <div className={styles.right}>
          <div className={styles.pill}>Signed in as {email || "student"}</div>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => (window.location.href = "/api/logout")}
          >
            Logout
          </button>
        </div>
      </div>

      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          <div className={styles.sideTitle}>
            Your ESAT
            <br />
            Workspace
          </div>

          <div className={styles.sideSub}>
            Practice tests + question bank + live classes.
          </div>

          <ul className={styles.nav}>
            <li>
              <button
                className={`${styles.navBtn} ${active === "practice" ? styles.navBtnOn : ""}`}
                onClick={() => hasPractice && setActive("practice")}
                type="button"
                aria-disabled={!hasPractice}
                disabled={!hasPractice}
                style={!hasPractice ? lockStyle : undefined}
                title={!hasPractice ? "Locked: esat-practice-tests not enabled" : "Practice Tests"}
              >
                <span className={styles.step}>1</span>
                <span className={styles.navLabel}>Practice Tests</span>
              </button>
            </li>

            <li>
              <button
                className={`${styles.navBtn} ${active === "bank" ? styles.navBtnOn : ""}`}
                onClick={() => hasBank && setActive("bank")}
                type="button"
                aria-disabled={!hasBank}
                disabled={!hasBank}
                style={!hasBank ? lockStyle : undefined}
                title={!hasBank ? "Locked: esat-question-bank not enabled" : "Question Bank"}
              >
                <span className={styles.step}>2</span>
                <span className={styles.navLabel}>Question Bank</span>
              </button>
            </li>

            <li>
              <button
                className={`${styles.navBtn} ${active === "classes" ? styles.navBtnOn : ""}`}
                onClick={() => hasClasses && setActive("classes")}
                type="button"
                aria-disabled={!hasClasses}
                disabled={!hasClasses}
                style={!hasClasses ? lockStyle : undefined}
                title={!hasClasses ? "Locked: esat-classes not enabled" : "Classes"}
              >
                <span className={styles.step}>3</span>
                <span className={styles.navLabel}>Classes</span>
              </button>
            </li>
            <li
              style={{
                marginTop: 22,
                paddingTop: 18,
                borderTop: "1px solid #E5E7EB",
              }}
            >
              <button
                onClick={() => setActive("resources")}
                type="button"
                title="ESAT Resources"
                style={{
                  width: "100%",
                  border: active === "resources" ? "1px solid #D0D5DD" : "1px solid #E5E7EB",
                  borderLeft: active === "resources" ? "5px solid #98A2B3" : "1px solid #E5E7EB",
                  background: active === "resources" ? "#F2F4F7" : "#FFFFFF",
                  color: "#344054",
                  borderRadius: 18,
                  padding: "14px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  cursor: "pointer",
                  fontWeight: 950,
                  fontSize: 20,
                  boxShadow: active === "resources" ? "0 10px 24px rgba(16,24,39,.06)" : "none",
                }}
              >
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 999,
                    display: "grid",
                    placeItems: "center",
                    background: "#F9FAFB",
                    border: "1px solid #D0D5DD",
                    color: "#667085",
                    fontSize: 17,
                    flex: "0 0 auto",
                  }}
                >
                  📁
                </span>
                <span>Resources</span>
              </button>
            </li>
          </ul>
        </aside>

        <main className={styles.main}>
          {!showNoAccess && <NotepadBanner />}
          {!showNoAccess ? <EsatPredictionStrip /> : null}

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
          ) : tour.demo ? tour.demo : tour.section === "bank" ? (
            <BankOverview embedded />
          ) : active === "practice" ? (
            <>
              <div className={styles.h1}>Practice Tests</div>

              <div className={styles.metaRow}>
                <div className={styles.meta}>
                  <span className={styles.dot} /> {currentTrack.subjects}
                </div>
                <div className={styles.meta}>
                  {visibleMocks.length} full mock test{visibleMocks.length === 1 ? "" : "s"}
                </div>
                {attemptsLoading ? <div className={styles.meta}>Loading attempts...</div> : null}
                {attemptsErr ? <div className={styles.meta}>Attempts not connected yet</div> : null}
              </div>

              <div data-tour-tracks=""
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
                    onClick={() => setActiveTrack(track.key)}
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

              <section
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
                  const total = latest?.total_questions || 0;
                  const score = latest?.score ?? 0;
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
                          ? `Attempt 1 · Score ${score}/${total || 81}${date ? ` · ${date}` : ""}`
                          : "Not attempted yet"}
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
                          {unavailable ? "Coming soon" : attempted ? "Retake →" : "Start →"}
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
                              Solutions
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
              <div className={styles.h1}>Question Bank</div>

              <div className={styles.metaRow}>
                <div className={styles.meta}>
                  <span className={styles.dot} /> ESAT Question Bank
                </div>
                <div className={styles.meta}>Topic practice · Difficulty filters · Solutions</div>
              </div>

              <div className={styles.card}>
                <div className={styles.cardTitle}>Start a practice session</div>
                <div className={styles.muted} style={{ marginTop: 6 }}>
                  Choose one module and a topic. Try five questions, then review your answers.
                </div>
                <div style={{ marginTop: 12 }}>
                  <a
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    href="/esat-question-bank"
                    style={{ display: "inline-flex", justifyContent: "center", textDecoration: "none" }}
                  >
                    Open ESAT Question Bank
                  </a>
                </div>
                <PastPaperPracticeLink />
              </div>

              <div className={styles.card}>
                <div className={styles.cardTitle}>Your ESAT Question Bank roadmap</div>
                <div className={styles.muted} style={{ marginTop: 6, marginBottom: 14, lineHeight: 1.55 }}>
                  The bank works across every ESAT pathway. Choose only the modules required for your application,
                  focus on one skill at a time, then use your saved results to decide what to practise next.
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                  {[
                    ["1", "Choose your modules", "Use the module cards to select Mathematics 1, Mathematics 2, Physics, Chemistry or Biology for your ESAT pathway."],
                    ["2", "Focus the practice", "Narrow the pool by topic, difficulty and status so each session targets a clear weakness rather than a random mix."],
                    ["3", "Set your pace", "Show the per-question timer for paced work, or hide it while you learn a method without pressure."],
                    ["4", "Check and review", "Use hints, worked solutions, Saved and Needs review to revisit questions that were slow, uncertain or incorrect."],
                    ["5", "Follow your progress", "Your answered, correct and accuracy totals are saved. As practice evidence grows, your predicted ESAT module scores update."],
                  ].map(([n, title, text]) => (
                    <div key={n} style={{ border: "1px solid rgba(122,31,36,.16)", borderRadius: 14, padding: 14, background: "#FFFDF7" }}>
                      <div style={{ width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: 999, background: "#FEC94F", color: "#7A1F24", fontWeight: 950, marginBottom: 9 }}>
                        {n}
                      </div>
                      <div style={{ color: "#141414", fontWeight: 900, fontSize: 14, marginBottom: 5 }}>{title}</div>
                      <div style={{ color: "#667085", fontSize: 12, lineHeight: 1.5, fontWeight: 650 }}>{text}</div>
                    </div>
                  ))}
                </div>
              </div>

              <details className={styles.card}>
                <summary
                  style={{
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 14,
                    listStyle: "none",
                  }}
                >
                  <div>
                    <div className={styles.cardTitle}>How to use the ESAT Question Bank</div>
                    <div className={styles.muted} style={{ marginTop: 5, lineHeight: 1.5 }}>
                      A quick guide to modules, filters, timing, navigation, review and your progress picture.
                    </div>
                  </div>

                  <span
                    style={{
                      flex: "0 0 auto",
                      padding: "8px 11px",
                      borderRadius: 999,
                      border: "1px solid rgba(122,31,36,.18)",
                      background: "#FFFDF7",
                      color: "#7A1F24",
                      fontSize: 12,
                      fontWeight: 900,
                      whiteSpace: "nowrap",
                    }}
                  >
                    Open guide ↓
                  </span>
                </summary>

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

                <div
                  style={{
                    width: "100%",
                    height: "78vh",
                    border: "1px solid #e5e7eb",
                    borderRadius: 14,
                    overflow: "hidden",
                    background: "#fff",
                  }}
                >
                  <iframe
                    src="/esat-classes/index.html"
                    title="ESAT Classes Schedule"
                    style={{
                      width: "100%",
                      height: "100%",
                      border: "none",
                      display: "block",
                      background: "white",
                    }}
                    allow="clipboard-read; clipboard-write; fullscreen"
                  />
                </div>
              </div>
            </>
          )}
        </main>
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
                    <b>Attempt {modalAttempts.length - index}</b>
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

