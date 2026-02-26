"use client";
import { useState, useEffect } from "react";
import SolvencyGauge from "./components/SolvencyGauge";
import styles from "./page.module.css";

interface SnapshotData {
  merkleRoot: string;
  totalLiabilities: string;
  totalAssets: string;
  treeDepth: number;
  userCount: number;
  timestamp: string;
}

// demo data (would come from the smart contract in production)
const DEMO_SNAPSHOTS: SnapshotData[] = [
  {
    merkleRoot: "0x5e748f538fa3c4b2a1f3d9c8e7b6a5d4c3b2a1f0e9d8c7b6a5d4c3b2a1f0e9d8",
    totalLiabilities: "4759470",
    totalAssets: "10000000",
    treeDepth: 7,
    userCount: 100,
    timestamp: new Date().toISOString(),
  },
  {
    merkleRoot: "0x3a2b1c0d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b",
    totalLiabilities: "3250000",
    totalAssets: "8500000",
    treeDepth: 7,
    userCount: 85,
    timestamp: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    merkleRoot: "0x7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e",
    totalLiabilities: "2100000",
    totalAssets: "5200000",
    treeDepth: 6,
    userCount: 50,
    timestamp: new Date(Date.now() - 172800000).toISOString(),
  },
];

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);
  const latest = DEMO_SNAPSHOTS[0];
  const totalAssets = parseInt(latest.totalAssets);
  const totalLiabilities = parseInt(latest.totalLiabilities);
  const surplus = totalAssets - totalLiabilities;
  const isSolvent = totalAssets >= totalLiabilities;

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>📊 Solvency Dashboard</h1>
        <p>Real-time proof-of-reserves overview for your exchange</p>
      </div>


      <div className="stats-grid">
        <div className="stat-card animate-in">
          <div className="label">Total Assets</div>
          <div className="value" style={{ color: "var(--accent-primary)" }}>
            ${totalAssets.toLocaleString()}
          </div>
          <div className="subtext">On-chain verified</div>
        </div>

        <div className="stat-card animate-in">
          <div className="label">Total Liabilities</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            ${totalLiabilities.toLocaleString()}
          </div>
          <div className="subtext">{latest.userCount} users included</div>
        </div>

        <div className="stat-card animate-in">
          <div className="label">Surplus</div>
          <div className="value" style={{ color: surplus > 0 ? "var(--success)" : "var(--danger)" }}>
            {surplus >= 0 ? "+" : ""}${surplus.toLocaleString()}
          </div>
          <div className="subtext">{((surplus / totalLiabilities) * 100).toFixed(1)}% excess reserves</div>
        </div>

        <div className="stat-card animate-in">
          <div className="label">Status</div>
          <div className="value">
            <span className={`badge ${isSolvent ? "success" : "danger"}`} style={{ fontSize: "1rem" }}>
              {isSolvent ? "● SOLVENT" : "⚠ INSOLVENT"}
            </span>
          </div>
          <div className="subtext">ZK-verified on-chain</div>
        </div>
      </div>


      <div className={styles.mainGrid}>

        <div className="glass-card animate-in">
          <h2 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 8, color: "var(--text-secondary)" }}>
            Collateral Ratio
          </h2>
          <SolvencyGauge totalAssets={totalAssets} totalLiabilities={totalLiabilities} />
        </div>


        <div className="glass-card animate-in">
          <h2 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 24, color: "var(--text-secondary)" }}>
            Reserve Breakdown
          </h2>


          <div className={styles.breakdownItem}>
            <div className={styles.breakdownLabel}>
              <span>On-chain Assets</span>
              <span style={{ fontWeight: 700 }}>${totalAssets.toLocaleString()}</span>
            </div>
            <div className="progress-bar">
              <div className="fill" style={{
                width: "100%",
                background: "var(--gradient-1)",
              }} />
            </div>
          </div>


          <div className={styles.breakdownItem}>
            <div className={styles.breakdownLabel}>
              <span>User Liabilities</span>
              <span style={{ fontWeight: 700 }}>${totalLiabilities.toLocaleString()}</span>
            </div>
            <div className="progress-bar">
              <div className="fill" style={{
                width: `${(totalLiabilities / totalAssets * 100).toFixed(1)}%`,
                background: "var(--gradient-3)",
              }} />
            </div>
          </div>


          <div className={styles.breakdownItem}>
            <div className={styles.breakdownLabel}>
              <span>Excess Reserves</span>
              <span style={{ fontWeight: 700, color: "var(--success)" }}>
                +${surplus.toLocaleString()}
              </span>
            </div>
            <div className="progress-bar">
              <div className="fill" style={{
                width: `${(surplus / totalAssets * 100).toFixed(1)}%`,
                background: "var(--gradient-2)",
              }} />
            </div>
          </div>


          <div className={styles.treeInfo}>
            <div className={styles.treeInfoItem}>
              <span className={styles.treeInfoLabel}>Merkle Root</span>
              <code className={styles.hash}>{latest.merkleRoot.substring(0, 22)}...</code>
            </div>
            <div className={styles.treeInfoItem}>
              <span className={styles.treeInfoLabel}>Tree Depth</span>
              <span>{latest.treeDepth}</span>
            </div>
            <div className={styles.treeInfoItem}>
              <span className={styles.treeInfoLabel}>Last Updated</span>
              <span>{new Date(latest.timestamp).toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>


      <div className="section animate-in" style={{ animationDelay: "0.3s" }}>
        <div className="section-header">
          <h2>Recent Snapshots</h2>
          <a href="/snapshots" className="btn btn-outline">View All →</a>
        </div>
        <div className="glass-card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Users</th>
                <th>Liabilities</th>
                <th>Assets</th>
                <th>Ratio</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_SNAPSHOTS.map((snap, i) => {
                const assets = parseInt(snap.totalAssets);
                const liabilities = parseInt(snap.totalLiabilities);
                const r = (assets / liabilities * 100).toFixed(1);
                const solvent = assets >= liabilities;
                return (
                  <tr key={i}>
                    <td className="mono">{new Date(snap.timestamp).toLocaleString()}</td>
                    <td>{snap.userCount}</td>
                    <td className="mono">${liabilities.toLocaleString()}</td>
                    <td className="mono">${assets.toLocaleString()}</td>
                    <td style={{ fontWeight: 700, color: solvent ? "var(--success)" : "var(--danger)" }}>
                      {r}%
                    </td>
                    <td>
                      <span className={`badge ${solvent ? "success" : "danger"}`}>
                        {solvent ? "SOLVENT" : "INSOLVENT"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
