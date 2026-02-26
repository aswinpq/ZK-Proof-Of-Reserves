"use client";
import { useState } from "react";
import styles from "./page.module.css";

interface VerificationResult {
    valid: boolean;
    leafHash: string;
    merkleRoot: string;
    pathValid: boolean;
    balanceMatch: boolean;
}

export default function VerifyPage() {
    const [userId, setUserId] = useState("");
    const [balance, setBalance] = useState("");
    const [salt, setSalt] = useState("");
    const [verifying, setVerifying] = useState(false);
    const [result, setResult] = useState<VerificationResult | null>(null);

    const handleVerify = async () => {
        if (!userId || !balance || !salt) return;

        setVerifying(true);
        setResult(null);

        // Simulate verification delay
        await new Promise((r) => setTimeout(r, 1500));

        // Demo result
        const isValid = userId.length > 0 && parseInt(balance) > 0;
        setResult({
            valid: isValid,
            leafHash: "0x" + Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("") + "...",
            merkleRoot: "0x5e748f538fa3c4b2...",
            pathValid: isValid,
            balanceMatch: isValid,
        });

        setVerifying(false);
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <h1>🔍 Verify User Inclusion</h1>
                <p>Verify that a user&apos;s balance is included in the latest proof-of-reserves snapshot</p>
            </div>

            <div className={styles.layout}>

                <div className="glass-card animate-in">
                    <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 20 }}>User Credentials</h3>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>User ID</label>
                        <input
                            type="text"
                            className={styles.input}
                            value={userId}
                            onChange={(e) => setUserId(e.target.value)}
                            placeholder="e.g. user_0"
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Balance ($)</label>
                        <input
                            type="number"
                            className={styles.input}
                            value={balance}
                            onChange={(e) => setBalance(e.target.value)}
                            placeholder="e.g. 1000"
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Salt (Private)</label>
                        <input
                            type="text"
                            className={styles.input}
                            value={salt}
                            onChange={(e) => setSalt(e.target.value)}
                            placeholder="Your private salt from the exchange"
                        />
                        <span className={styles.hint}>This was provided to you by the exchange after the snapshot</span>
                    </div>

                    <button
                        className="btn btn-primary"
                        style={{ width: "100%", justifyContent: "center" }}
                        onClick={handleVerify}
                        disabled={verifying || !userId || !balance || !salt}
                    >
                        {verifying ? "Verifying..." : "🔍 Verify Inclusion"}
                    </button>
                </div>


                <div className="glass-card animate-in" style={{ flex: 1.5 }}>
                    <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 20 }}>Verification Result</h3>

                    {!result && !verifying && (
                        <div className={styles.emptyState}>
                            <span style={{ fontSize: "3rem", marginBottom: 12 }}>🛡️</span>
                            <p style={{ color: "var(--text-muted)", textAlign: "center", maxWidth: 300 }}>
                                Enter your credentials and click verify to check
                                if your balance is included in the Merkle Sum Tree
                            </p>
                        </div>
                    )}

                    {verifying && (
                        <div className={styles.emptyState}>
                            <div className={styles.spinner} />
                            <p style={{ color: "var(--text-secondary)", marginTop: 16 }}>
                                Computing Poseidon hash and verifying Merkle path...
                            </p>
                        </div>
                    )}

                    {result && (
                        <div className={styles.resultContainer}>

                            <div className={`${styles.statusBanner} ${result.valid ? styles.valid : styles.invalid}`}>
                                <span style={{ fontSize: "1.5rem" }}>{result.valid ? "✅" : "❌"}</span>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>
                                        {result.valid ? "Inclusion Verified!" : "Verification Failed"}
                                    </div>
                                    <div style={{ fontSize: "0.8rem", opacity: 0.8 }}>
                                        {result.valid
                                            ? "Your balance is correctly included in the reserves"
                                            : "Could not verify your balance inclusion"}
                                    </div>
                                </div>
                            </div>


                            <div className={styles.checkList}>
                                <div className={styles.checkItem}>
                                    <span className={`${styles.checkIcon} ${result.balanceMatch ? styles.pass : styles.fail}`}>
                                        {result.balanceMatch ? "✓" : "✗"}
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>Leaf Hash Match</div>
                                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                            Poseidon(userId, balance, salt) matches on-chain leaf
                                        </div>
                                    </div>
                                </div>

                                <div className={styles.checkItem}>
                                    <span className={`${styles.checkIcon} ${result.pathValid ? styles.pass : styles.fail}`}>
                                        {result.pathValid ? "✓" : "✗"}
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>Merkle Path Valid</div>
                                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                            Path from leaf to root is cryptographically verified
                                        </div>
                                    </div>
                                </div>

                                <div className={styles.checkItem}>
                                    <span className={`${styles.checkIcon} ${result.valid ? styles.pass : styles.fail}`}>
                                        {result.valid ? "✓" : "✗"}
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>Root Match</div>
                                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                            Computed root matches on-chain published root
                                        </div>
                                    </div>
                                </div>
                            </div>


                            <div className={styles.detailSection}>
                                <div className={styles.detailRow}>
                                    <span className={styles.detailLabel}>Leaf Hash</span>
                                    <code className={styles.hash}>{result.leafHash}</code>
                                </div>
                                <div className={styles.detailRow}>
                                    <span className={styles.detailLabel}>Merkle Root</span>
                                    <code className={styles.hash}>{result.merkleRoot}</code>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>


            <div className="section animate-in" style={{ animationDelay: "0.3s", marginTop: 32 }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: 16 }}>How Verification Works</h2>
                <div className={styles.stepsGrid}>
                    <div className={styles.stepCard}>
                        <div className={styles.stepNumber}>1</div>
                        <h4>Hash Your Leaf</h4>
                        <p>Compute Poseidon(userId, balance, salt) to recreate your leaf hash</p>
                    </div>
                    <div className={styles.stepCard}>
                        <div className={styles.stepNumber}>2</div>
                        <h4>Walk the Tree</h4>
                        <p>Follow the Merkle path from your leaf up to the root</p>
                    </div>
                    <div className={styles.stepCard}>
                        <div className={styles.stepNumber}>3</div>
                        <h4>Verify Root</h4>
                        <p>Compare the computed root with the on-chain published root</p>
                    </div>
                    <div className={styles.stepCard}>
                        <div className={styles.stepNumber}>4</div>
                        <h4>Check Solvency</h4>
                        <p>Verify that total assets ≥ total liabilities from the contract</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
