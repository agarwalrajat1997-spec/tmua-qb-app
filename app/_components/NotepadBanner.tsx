import { ERASABLE_NOTEPAD_AMAZON_URL } from "@/lib/erasable-notepad-popup";
import styles from "./NotepadBanner.module.css";

export default function NotepadBanner() {
  return <a className={styles.banner} href={ERASABLE_NOTEPAD_AMAZON_URL} target="_blank" rel="noopener noreferrer">
    <svg aria-hidden="true" width="24" height="26" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <rect x="3" y="3" width="18" height="21" rx="3"/><path d="M8 1v5m8-5v5M7 11h10M7 15h10M7 19h6"/>
    </svg>
    <strong>Erasable practice notepad</strong>
    <span className={styles.price}><del>£28.99</del> £19.99</span>
    <span className={styles.action}>Amazon UK ↗</span>
  </a>;
}
