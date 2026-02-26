"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Sidebar.module.css";

const NAV_ITEMS = [
    { href: "/", label: "Dashboard", icon: "📊" },
    { href: "/snapshots", label: "Snapshot History", icon: "📋" },
    { href: "/generate", label: "Generate Snapshot", icon: "⚡" },
    { href: "/verify", label: "Verify User", icon: "🔍" },
];

export default function Sidebar() {
    const pathname = usePathname();

    return (
        <nav className={styles.sidebar}>
            <div className={styles.logo}>
                <div className={styles.logoIcon}>🛡️</div>
                <div>
                    <div className={styles.logoTitle}>Proof of Reserves</div>
                    <div className={styles.logoSubtitle}>Exchange Dashboard</div>
                </div>
            </div>

            <div className={styles.nav}>
                {NAV_ITEMS.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`${styles.navItem} ${pathname === item.href ? styles.active : ""
                            }`}
                    >
                        <span className={styles.navIcon}>{item.icon}</span>
                        <span>{item.label}</span>
                    </Link>
                ))}
            </div>

            <div className={styles.footer}>
                <div className={styles.statusDot} />
                <span>System Online</span>
            </div>
        </nav>
    );
}
