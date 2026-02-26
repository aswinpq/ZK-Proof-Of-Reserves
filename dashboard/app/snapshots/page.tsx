"use client";
import { useState } from "react";
import styles from "./page.module.css";

interface Snapshot {
    id: number;
    merkleRoot: string;
    totalLiabilities: number;
    totalAssets: number;
    userCount: number;
    treeDepth: number;
    timestamp: string;
    txHash?: string;
}

const SNAPSHOTS: Snapshot[] = [
    {
        id: 1,
        merkleRoot: "0x5e748f538fa3c4b2a1f3d9c8e7b6a5d4c3b2a1f0e9d8c7b6a5d4c3b2a1f0e9d8",
        totalLiabilities: 4759470,
        totalAssets: 10000000,
        userCount: 100,
        treeDepth: 7,
        timestamp: new Date().toISOString(),
        txHash: "0xabc123...def456",
    },
    {
        id: 2,
        merkleRoot: "0x3a2b1c0d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b",
        totalLiabilities: 3250000,
        totalAssets: 8500000,
        userCount: 85,
        treeDepth: 7,
        timestamp: new Date(Date.now() - 86400000).toISOString(),
        txHash: "0x789abc...012def",
    },
    {
        id: 3,
        merkleRoot: "0x7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e",
        totalLiabilities: 2100000,
        totalAssets: 5200000,
        userCount: 50,
        treeDepth: 6,
        timestamp: new Date(Date.now() - 172800000).toISOString(),
        txHash: "0x345678...9abcde",
    },
    {
        id: 4,
        merkleRoot: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
        totalLiabilities: 1800000,
        totalAssets: 4000000,
        userCount: 40,
        treeDepth: 6,
        timestamp: new Date(Date.now() - 259200000).toISOString(),
    },
    {
        id: 5,
        merkleRoot: "0xfedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210",
        totalLiabilities: 950000,
        totalAssets: 2500000,
        userCount: 25,
        treeDepth: 5,
        timestamp: new Date(Date.now() - 345600000).toISOString(),
    },
];

export default function SnapshotsPage() {
    const [selected, setSelected] = useState<Snapshot | null>(null);

    return (
        <div className="page-container">
            <div className="page-header">
                <h1>📋 Snapshot History</h1>
                <p>Chronological audit log of all proof-of-reserves snapshots</p>
            </div>


            <div className="stats-grid">
                <div className="stat-card animate-in">
                    <div className="label">Total Snapshots</div>
                    <div className="value">{SNAPSHOTS.length}</div>
                </div>
                <div className="stat-card animate-in">
                    <div className="label">Latest Ratio</div>
                    <div className="value" style={{ color: "var(--success)" }}>
                        {(SNAPSHOTS[0].totalAssets / SNAPSHOTS[0].totalLiabilities * 100).toFixed(1)}%
                    </div>
                </div>
                <div className="stat-card animate-in">
                    <div className="label">Users Covered</div>
                    <div className="value">{SNAPSHOTS[0].userCount}</div>
                </div>
            </div>


            <div className={styles.layout}>
                <div className="glass-card animate-in" style={{ padding: 0, overflow: "hidden", flex: 2 }}>
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Date & Time</th>
                                <th>Users</th>
                                <th>Liabilities</th>
                                <th>Assets</th>
                                <th>Ratio</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {SNAPSHOTS.map((snap) => {
                                const ratio = (snap.totalAssets / snap.totalLiabilities * 100).toFixed(1);
                                const solvent = snap.totalAssets >= snap.totalLiabilities;
                                const isSelected = selected?.id === snap.id;
                                return (
                                    <tr
                                        key={snap.id}
                                        onClick={() => setSelected(snap)}
                                        style={{
                                            cursor: "pointer",
                                            background: isSelected ? "var(--bg-accent)" : undefined,
                                        }}
                                    >
                                        <td className="mono" style={{ color: "var(--text-muted)" }}>{snap.id}</td>
                                        <td className="mono">{new Date(snap.timestamp).toLocaleString()}</td>
                                        <td>{snap.userCount}</td>
                                        <td className="mono">${snap.totalLiabilities.toLocaleString()}</td>
                                        <td className="mono">${snap.totalAssets.toLocaleString()}</td>
                                        <td style={{ fontWeight: 700, color: solvent ? "var(--success)" : "var(--danger)" }}>
                                            {ratio}%
                                        </td>
                                        <td>
                                            <span className={`badge ${solvent ? "success" : "danger"}`}>
                                                {solvent ? "✓" : "⚠"}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>


                {selected && (
                    <div className={`glass-card animate-in ${styles.detailPanel}`}>
                        <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 20 }}>
                            Snapshot #{selected.id} Details
                        </h3>

                        <div className={styles.detailGrid}>
                            <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Merkle Root</span>
                                <code className={styles.detailHash}>{selected.merkleRoot.substring(0, 22)}...</code>
                            </div>
                            <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Tree Depth</span>
                                <span>{selected.treeDepth}</span>
                            </div>
                            <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Total Liabilities</span>
                                <span>${selected.totalLiabilities.toLocaleString()}</span>
                            </div>
                            <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Total Assets</span>
                                <span>${selected.totalAssets.toLocaleString()}</span>
                            </div>
                            <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Surplus</span>
                                <span style={{ color: "var(--success)" }}>
                                    +${(selected.totalAssets - selected.totalLiabilities).toLocaleString()}
                                </span>
                            </div>
                            {selected.txHash && (
                                <div className={styles.detailItem}>
                                    <span className={styles.detailLabel}>Tx Hash</span>
                                    <code className={styles.detailHash}>{selected.txHash}</code>
                                </div>
                            )}
                        </div>

                        <button
                            className="btn btn-outline"
                            style={{ width: "100%", marginTop: 16, justifyContent: "center" }}
                            onClick={() => setSelected(null)}
                        >
                            Close
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
