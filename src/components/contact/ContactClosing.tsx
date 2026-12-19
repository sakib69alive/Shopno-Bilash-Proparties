import { closingStatement } from "@/content/contact";
import styles from "./ContactDesktop.module.css";

export function ContactClosing() {
  return (
    <div className={styles.closing}>
      <p className="font-serif-display">{closingStatement}</p>
    </div>
  );
}
