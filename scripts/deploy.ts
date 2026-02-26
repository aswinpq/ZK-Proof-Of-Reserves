// Deploy ProofOfReserves contracts to Sepolia testnet.
// Requires SEPOLIA_RPC_URL and PRIVATE_KEY in .env, compiled circuit artifacts,
// and compiled contracts (npx hardhat compile).
import * as fs from "fs";
import * as path from "path";

async function main() {
    const hre = require("hardhat");
    const { ethers } = hre;

    const [deployer] = await ethers.getSigners();
    console.log("=== Deploying ProofOfReserves to Sepolia ===\n");
    console.log(`  Deployer:  ${deployer.address}`);

    const balance = await ethers.provider.getBalance(deployer.address);
    console.log(`  Balance:   ${ethers.formatEther(balance)} ETH\n`);

    // Deploy Groth16Verifier
    console.log("Deploying Groth16Verifier...");
    const verifierPath = path.join(__dirname, "..", "contracts", "Groth16Verifier.sol");
    if (!fs.existsSync(verifierPath)) {
        console.error("Groth16Verifier.sol not found. Run 'npx ts-node scripts/setup.ts' first.");
        process.exit(1);
    }

    const Verifier = await ethers.getContractFactory("Groth16Verifier");
    const verifier = await Verifier.deploy();
    await verifier.waitForDeployment();
    const verifierAddr = await verifier.getAddress();
    console.log(`  Groth16Verifier deployed at: ${verifierAddr}`);

    // Deploy ProofOfReserves
    console.log("\nDeploying ProofOfReserves...");
    const ProofOfReserves = await ethers.getContractFactory("ProofOfReserves");
    const por = await ProofOfReserves.deploy(verifierAddr, deployer.address);
    await por.waitForDeployment();
    const porAddr = await por.getAddress();
    console.log(`  ProofOfReserves deployed at: ${porAddr}`);

    // Publish initial snapshot if one exists
    const snapshotPath = path.join(__dirname, "..", "build", "snapshot", "snapshot.json");
    if (fs.existsSync(snapshotPath)) {
        console.log("\nPublishing initial snapshot...");
        const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf-8"));

        await por.publishSnapshotSimple(
            BigInt(snapshot.merkleRoot),
            BigInt(snapshot.totalLiabilities),
            BigInt(snapshot.totalAssets)
        );
        console.log("  Initial snapshot published!");
        console.log(`  Merkle root:       ${snapshot.merkleRoot}`);
        console.log(`  Total liabilities: $${snapshot.totalLiabilities}`);
        console.log(`  Total assets:      $${snapshot.totalAssets}`);
        console.log(`  Is solvent:        ${await por.isSolvent()}`);
    }

    // Save deployment info
    const deployment = {
        network: "sepolia",
        chainId: 11155111,
        deployer: deployer.address,
        contracts: {
            Groth16Verifier: verifierAddr,
            ProofOfReserves: porAddr,
        },
        timestamp: new Date().toISOString(),
    };

    const deployDir = path.join(__dirname, "..", "deployments");
    if (!fs.existsSync(deployDir)) fs.mkdirSync(deployDir, { recursive: true });
    fs.writeFileSync(
        path.join(deployDir, "sepolia.json"),
        JSON.stringify(deployment, null, 2)
    );

    console.log("\n=== Deployment Complete ===");
    console.log(`\nDeployment info saved to deployments/sepolia.json`);
    console.log(`\nVerify on Etherscan:`);
    console.log(`  https://sepolia.etherscan.io/address/${verifierAddr}`);
    console.log(`  https://sepolia.etherscan.io/address/${porAddr}`);
}

main().catch((err) => {
    console.error("Deployment failed:", err);
    process.exit(1);
});
