import {
  januaryCheckout,
  JANUARY_OFFER_PRICE,
  JANUARY_USUAL_PRICE,
} from "@/lib/january-offer";
import styles from "./JanuaryAccessOffer.module.css";

type Props = { programme: "tmua" | "esat"; existingStudent?: boolean };

export default function JanuaryAccessOffer({ programme, existingStudent = false }: Props) {
  const name = programme.toUpperCase();

  return (
    <section className={styles.offer} aria-label={`${name} Holiday Offer`}>
      <div className={styles.copy}>
        <span className={styles.eyebrow}><span aria-hidden="true">🎄 </span>Holiday Offer<span aria-hidden="true"> ✨</span></span>
        <div className={styles.title}>
          Full {name} access <strong>£{JANUARY_OFFER_PRICE}</strong>
          <span className={styles.usual}><span className={styles.srOnly}>Standard price </span><s>£{JANUARY_USUAL_PRICE}</s></span>
        </div>
        <p>{name} Question Bank + Practice Test Series.</p>
        <p className={styles.terms}>One payment for one year of access. Save £30 at checkout.</p>
        {existingStudent ? <p className={styles.existing}>Offer shown for reference. Your existing access is unchanged.</p> : null}
      </div>
      <a className={styles.cta} href={januaryCheckout(programme)} target="_blank" rel="noopener noreferrer">
        Get {name} for £{JANUARY_OFFER_PRICE} <span aria-hidden="true">↗</span>
      </a>
    </section>
  );
}
