"use client";
import styles from "./SolvencyGauge.module.css";

interface SolvencyGaugeProps {
    totalAssets: number;
    totalLiabilities: number;
}

export default function SolvencyGauge({ totalAssets, totalLiabilities }: SolvencyGaugeProps) {
    const ratio = totalLiabilities > 0 ? totalAssets / totalLiabilities : 0;
    const percent = Math.min(ratio * 100, 200); // Cap at 200% for the gauge
    const isSolvent = totalAssets >= totalLiabilities;

    // SVG circle math
    const cx = 100, cy = 100, r = 88;
    const circumference = 2 * Math.PI * r;
    const dashPercent = Math.min(percent / 200, 1); // 200% = full circle
    const dashOffset = circumference * (1 - dashPercent);
    const color = isSolvent ? "var(--success)" : "var(--danger)";

    return (
        <div className={styles.container}>
            <div className={styles.gaugeRing}>
                <svg width="200" height="200" viewBox="0 0 200 200">
                    <circle cx={cx} cy={cy} r={r} className={styles.bgRing} />
                    <circle
                        cx={cx} cy={cy} r={r}
                        className={styles.fgRing}
                        style={{
                            strokeDasharray: circumference,
                            strokeDashoffset: dashOffset,
                            stroke: color,
                        }}
                    />
                </svg>
                <div className={styles.center}>
                    <span className={styles.ratio} style={{
                        background: isSolvent ? "var(--gradient-2)" : "var(--gradient-3)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        backgroundClip: "text",
                    }}>
                        {(ratio * 100).toFixed(1)}%
                    </span>
                    <span className={styles.label}>Collateral Ratio</span>
                </div>
            </div>

            <div className={styles.legend}>
                <div className={styles.legendItem}>
                    <div className={styles.legendDot} style={{ background: "var(--accent-primary)" }} />
                    <span>Assets: ${totalAssets.toLocaleString()}</span>
                </div>
                <div className={styles.legendItem}>
                    <div className={styles.legendDot} style={{ background: "var(--warning)" }} />
                    <span>Liabilities: ${totalLiabilities.toLocaleString()}</span>
                </div>
            </div>

            <div className={`badge ${isSolvent ? "success" : "danger"}`} style={{ marginTop: 12 }}>
                <span style={{ fontSize: "0.6rem" }}>{isSolvent ? "●" : "⚠"}</span>
                {isSolvent ? "SOLVENT" : "INSOLVENT"}
            </div>
        </div>
    );
}
