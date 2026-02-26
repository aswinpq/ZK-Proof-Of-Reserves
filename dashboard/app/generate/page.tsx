"use client";
import { useState } from "react";
import styles from "./page.module.css";

type Step = "config" | "building" | "proving" | "complete";

interface LogEntry {
    time: string;
    message: string;
    type: "info" | "success" | "error";
}

export default function GeneratePage() {
    const [step, setStep] = useState<Step>("config");
    const [userCount, setUserCount] = useState(100);
    const [totalAssets, setTotalAssets] = useState(10000000);
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [progress, setProgress] = useState(0);

    const addLog = (message: string, type: LogEntry["type"] = "info") => {
        setLogs((prev) => [...prev, {
            time: new Date().toLocaleTimeString(),
            message,
            type,
        }]);
    };

    const simulate = async () => {
        setStep("building");
        setLogs([]);
        setProgress(0);

        addLog(`Generating ${userCount} fake users...`);
        await delay(600);
        setProgress(10);

        addLog(`Users generated. Total liabilities: ~$${(userCount * 4500).toLocaleString()}`);
        await delay(400);
        setProgress(20);

        addLog("Building Merkle Sum Tree...");
        await delay(800);
        setProgress(35);

        addLog(`Tree built: depth=${Math.ceil(Math.log2(userCount))}, ${userCount} leaves`, "success");
        await delay(300);
        setProgress(45);

        addLog("Generating individual user proofs...");
        await delay(1000);
        addLog(`${userCount} user proofs saved`, "success");
        setProgress(55);

        setStep("proving");
        addLog("Preparing circuit inputs...");
        await delay(400);
        setProgress(65);

        addLog("Loading WASM circuit...");
        await delay(500);
        setProgress(70);

        addLog("Computing witness...");
        await delay(1200);
        setProgress(80);

        addLog("Generating Groth16 proof...");
        await delay(1500);
        setProgress(90);

        addLog("ZK proof generated successfully!", "success");
        await delay(300);
        setProgress(95);

        addLog("Exporting Solidity calldata...");
        await delay(300);

        addLog("Snapshot complete! Artifacts saved to build/snapshot/", "success");
        setProgress(100);
        setStep("complete");
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <h1>⚡ Generate Snapshot</h1>
                <p>Build a new proof-of-reserves snapshot with ZK proof</p>
            </div>

            <div className={styles.layout}>

                <div className="glass-card animate-in">
                    <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 20 }}>Configuration</h3>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Number of Users</label>
                        <input
                            type="number"
                            className={styles.input}
                            value={userCount}
                            onChange={(e) => setUserCount(parseInt(e.target.value) || 0)}
                            disabled={step !== "config"}
                            min={1}
                            max={1024}
                        />
                        <span className={styles.hint}>Max 1024 (circuit depth=10)</span>
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Total On-Chain Assets ($)</label>
                        <input
                            type="number"
                            className={styles.input}
                            value={totalAssets}
                            onChange={(e) => setTotalAssets(parseInt(e.target.value) || 0)}
                            disabled={step !== "config"}
                        />
                        <span className={styles.hint}>Must be ≥ total liabilities for solvency</span>
                    </div>

                    {step === "config" && (
                        <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center", marginTop: 12 }} onClick={simulate}>
                            ⚡ Generate Snapshot
                        </button>
                    )}

                    {step === "complete" && (
                        <button
                            className="btn btn-outline"
                            style={{ width: "100%", justifyContent: "center", marginTop: 12 }}
                            onClick={() => { setStep("config"); setLogs([]); setProgress(0); }}
                        >
                            ↺ Reset
                        </button>
                    )}
                </div>


                <div className="glass-card animate-in" style={{ flex: 2 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                        <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>
                            {step === "config" && "Ready"}
                            {step === "building" && "Building Tree..."}
                            {step === "proving" && "Generating ZK Proof..."}
                            {step === "complete" && "✓ Complete"}
                        </h3>
                        {step !== "config" && (
                            <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--accent-primary)" }}>
                                {progress}%
                            </span>
                        )}
                    </div>

                    {step !== "config" && (
                        <div className="progress-bar" style={{ marginBottom: 20, height: 6 }}>
                            <div className="fill" style={{
                                width: `${progress}%`,
                                background: step === "complete" ? "var(--gradient-2)" : "var(--gradient-1)",
                            }} />
                        </div>
                    )}

                    <div className={styles.logContainer}>
                        {logs.length === 0 ? (
                            <div className={styles.emptyState}>
                                <span style={{ fontSize: "2rem", marginBottom: 8 }}>📦</span>
                                <p>Configure parameters and click Generate to start</p>
                            </div>
                        ) : (
                            logs.map((log, i) => (
                                <div key={i} className={`${styles.logEntry} ${styles[log.type]}`}>
                                    <span className={styles.logTime}>{log.time}</span>
                                    <span className={styles.logMsg}>{log.message}</span>
                                </div>
                            ))
                        )}
                    </div>

                    {step === "complete" && (
                        <div className={styles.resultCard}>
                            <div className={styles.resultItem}>
                                <span>Users</span>
                                <strong>{userCount}</strong>
                            </div>
                            <div className={styles.resultItem}>
                                <span>Tree Depth</span>
                                <strong>{Math.ceil(Math.log2(userCount))}</strong>
                            </div>
                            <div className={styles.resultItem}>
                                <span>ZK Proof</span>
                                <strong style={{ color: "var(--success)" }}>✓ Generated</strong>
                            </div>
                            <div className={styles.resultItem}>
                                <span>Calldata</span>
                                <strong style={{ color: "var(--success)" }}>✓ Exported</strong>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
